// api/lib/teslai/scanner.js — TeslAI: scanner continuo di modelli e condizioni (28 dic 2026)
//
// Cosa fa:
//  1. legge l'elenco modelli di ogni fornitore che ne ha uno (Groq, OpenRouter, OVH, Gemini, Scaleway) e lo riduce a una foto compatta
//     { id modello -> { in, out, ctx, att } }  (prezzi in dollari per milione di token quando il fornitore li dichiara);
//  2. confronta con la foto precedente: modelli nuovi, spariti, prezzo cambiato, finestra di contesto cambiata, modello disattivato;
//  3. guarda alcune pagine di condizioni (limiti, prezzi): se il testo è cambiato lo segnala come "da guardare";
//  4. classifica ogni variazione: critico (tocca un modello che usiamo), avviso, informazione.
// Non decide nulla e non cambia nulla: segnala. Le funzioni sono pure e ricevono `deps` (fetch, tempo) per essere provate senza rete.
import { MODELLI_IN_USO, PAGINE_DA_OSSERVARE, NOMI_PAGINE } from './catalog.js';

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const perMilione = (v) => { const n = num(v); return n == null ? null : Math.round(n * 1e6 * 10000) / 10000; };

// ── Lettura delle liste (ogni parser è difensivo: se il formato cambia, restituisce [] e lo scanner lo segnala) ──
export const FONTI_LISTE = {
  groq: {
    nome: 'Groq', env: 'GROQ_API_KEY',
    url: () => 'https://api.groq.com/openai/v1/models',
    parse: (j) => (j && Array.isArray(j.data) ? j.data : []).map(m => ({ id: m.id, ctx: num(m.context_window), att: m.active !== false })),
  },
  openrouter: {
    nome: 'OpenRouter', env: null,
    url: () => 'https://openrouter.ai/api/v1/models',
    parse: (j) => (j && Array.isArray(j.data) ? j.data : []).map(m => ({
      id: m.id, in: perMilione(m.pricing && m.pricing.prompt), out: perMilione(m.pricing && m.pricing.completion), ctx: num(m.context_length), att: true,
    })),
  },
  ovh: {
    nome: 'OVHcloud', env: null,
    url: () => 'https://catalog.endpoints.ai.ovh.net/rest/v1/models_v2',
    parse: (j) => {
      const arr = Array.isArray(j) ? j : (j && (j.models || j.data || j.items)) || [];
      return arr.map(m => ({ id: m.id || m.name || m.model || m.slug, ctx: num(m.contextSize || m.context_size || m.contextWindow || m.context_length), att: m.deprecated ? false : true }))
        .filter(m => m.id);
    },
  },
  gemini: {
    nome: 'Gemini', env: 'GEMINI_API_KEY',
    url: () => 'https://generativelanguage.googleapis.com/v1beta/openai/models',
    parse: (j) => (j && Array.isArray(j.data) ? j.data : []).map(m => ({ id: String(m.id || '').replace(/^models\//, ''), att: true })).filter(m => m.id),
  },
  scaleway: {
    nome: 'Scaleway', env: 'SCALEWAY_API_KEY',
    url: () => 'https://api.scaleway.ai/v1/models',
    parse: (j) => (j && Array.isArray(j.data) ? j.data : []).map(m => ({ id: m.id, att: true })),
  },
};

async function leggiLista(deps, id, fonte) {
  const key = fonte.env ? deps.env[fonte.env] : '';
  if (fonte.env && !key) return { id, nome: fonte.nome, stato: 'saltata', motivo: 'manca ' + fonte.env + ' su Vercel' };
  try {
    const r = await deps.fetch(fonte.url(), { headers: key ? { Authorization: 'Bearer ' + key } : {}, signal: AbortSignal.timeout(12000) });
    if (!r.ok) return { id, nome: fonte.nome, stato: 'errore', motivo: 'HTTP ' + r.status };
    const j = await r.json();
    const modelli = fonte.parse(j);
    if (!modelli.length) return { id, nome: fonte.nome, stato: 'errore', motivo: 'elenco vuoto o formato cambiato' };
    const foto = {};
    for (const m of modelli) foto[m.id] = { in: m.in ?? null, out: m.out ?? null, ctx: m.ctx ?? null, att: m.att !== false };
    return { id, nome: fonte.nome, stato: 'ok', foto, n: modelli.length };
  } catch (e) {
    return { id, nome: fonte.nome, stato: 'errore', motivo: String(e && e.message || e).slice(0, 120) };
  }
}

// ── Pagine di condizioni: hash del testo "pulito" ──
export function pulisciHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
// 31 dic 2026: l'impronta di TUTTA la pagina cambiava quasi ogni giorno senza che cambiasse un limite (falsi avvisi).
// Ora si confrontano solo le frasi che parlano di limiti o prezzi E contengono un numero.
// Le righe di tabella con un numero si tengono sempre: i limiti stanno quasi sempre li'.
export function frasiLimiti(grezzo) {
  const righe = String(grezzo || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<tr[\s>][\s\S]*?<\/tr>/gi, r => '\n| ' + r.replace(/\s+/g, ' ').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, ' ') + '\n')
    .replace(/<\/(?:p|li|h\d|div|section)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').toLowerCase().split('\n');
  const out = new Set();
  for (const r of righe) {
    const tab = r.trim().startsWith('|');
    for (const x of tab ? [r] : r.split(/(?<=[.;!?])\s+/)) {
      const f = x.replace(/\s+/g, ' ').trim();
      if (f.length < 8 || f.length > 400 || !/\d/.test(f)) continue;
      if (tab || /limit|request|per (?:minute|day|month)|\brpm\b|\brpd\b|\btpm\b|\btpd\b|neuron|credit|free|reset|\$|€/.test(f)) out.add(f);
    }
  }
  return [...out].sort().slice(0, 500);
}
export function confrontaFrasi(prima, ora) {
  const a = new Set(prima), b = new Set(ora);
  return { nuove: ora.filter(x => !a.has(x)), tolte: prima.filter(x => !b.has(x)) };
}
async function impronta(testo) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo));
  return Array.from(new Uint8Array(d)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function leggiPagina(deps, p) {
  try {
    const r = await deps.fetch(p.url, { headers: { 'User-Agent': 'TeslAI-scanner (ainstain.site)' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) return { id: p.id, stato: 'errore', motivo: 'HTTP ' + r.status };
    const grezzo = await r.text(), t = pulisciHtml(grezzo);
    if (t.length < 500) return { id: p.id, stato: 'errore', motivo: 'pagina quasi vuota (si carica con JavaScript?)' };
    return { id: p.id, stato: 'ok', h: await impronta(t), len: t.length, frasi: frasiLimiti(grezzo) };
  } catch (e) { return { id: p.id, stato: 'errore', motivo: String(e && e.message || e).slice(0, 120) }; }
}

// ── Confronto tra due foto di un fornitore ──
export function confrontaLista(provId, vecchia, nuova, inUso = MODELLI_IN_USO) {
  const out = [];
  const usato = (id) => inUso.includes(id) || inUso.some(u => id.endsWith('/' + u) || u.endsWith('/' + id));
  for (const id of Object.keys(nuova)) {
    const n = nuova[id], v = vecchia[id];
    if (!v) {
      const gratis = n.in === 0 && n.out === 0;
      out.push({ sev: 'info', prov: provId, modello: id, tipo: 'nuovo', testo: 'Nuovo modello' + (gratis ? ' GRATUITO' : '') + (n.in != null && !gratis ? ' (' + n.in + ' / ' + n.out + ' $ per milione di token in/out)' : '') });
      continue;
    }
    if (v.att && !n.att) out.push({ sev: usato(id) ? 'critico' : 'avviso', prov: provId, modello: id, tipo: 'disattivato', testo: 'Il fornitore lo segna come non più attivo' });
    if (v.in !== n.in || v.out !== n.out) {
      const peggio = (n.in != null && v.in != null && n.in > v.in) || (n.out != null && v.out != null && n.out > v.out);
      const eraGratis = v.in === 0 && v.out === 0, oraGratis = n.in === 0 && n.out === 0;
      const testo = eraGratis && !oraGratis ? 'NON è più gratuito (' + n.in + ' / ' + n.out + ' $ per milione)' : !eraGratis && oraGratis ? 'È diventato GRATUITO' : 'Prezzo cambiato: ' + v.in + '/' + v.out + ' → ' + n.in + '/' + n.out + ' $ per milione';
      out.push({ sev: (usato(id) || eraGratis) && peggio ? 'critico' : usato(id) ? 'avviso' : 'info', prov: provId, modello: id, tipo: 'prezzo', testo });
    }
    if (v.ctx != null && n.ctx != null && v.ctx !== n.ctx) out.push({ sev: usato(id) ? 'avviso' : 'info', prov: provId, modello: id, tipo: 'contesto', testo: 'Finestra di contesto: ' + v.ctx + ' → ' + n.ctx });
  }
  for (const id of Object.keys(vecchia)) {
    if (!nuova[id]) out.push({ sev: usato(id) ? 'critico' : 'info', prov: provId, modello: id, tipo: 'sparito', testo: usato(id) ? 'SPARITO dall\'elenco ed è nella nostra catena' : 'Sparito dall\'elenco' });
  }
  return out;
}

// ── Scansione completa ──
// deps = { env, fetch, now(): Date, carica(id) -> foto salvata|null }, opz = { fonti?: [id], pagine?: bool }
export async function scansiona(deps, opz = {}) {
  const ids = opz.fonti || Object.keys(FONTI_LISTE);
  const letture = await Promise.all(ids.map(id => leggiLista(deps, id, FONTI_LISTE[id])));
  const pagine = opz.pagine === false ? [] : await Promise.all(PAGINE_DA_OSSERVARE.map(p => leggiPagina(deps, p)));

  const variazioni = [], salvare = { liste: {}, pagine: {} }, stato = [];
  for (const l of letture) {
    stato.push({ tipo: 'lista', id: l.id, nome: l.nome, stato: l.stato, n: l.n, motivo: l.motivo });
    if (l.stato !== 'ok') {
      if (l.stato === 'errore') variazioni.push({ sev: 'avviso', prov: l.id, modello: '', tipo: 'scansione', testo: 'Impossibile leggere l\'elenco di ' + l.nome + ': ' + l.motivo });
      continue;
    }
    const prima = await deps.carica('lista:' + l.id);
    if (prima) variazioni.push(...confrontaLista(l.id, prima, l.foto));
    else variazioni.push({ sev: 'info', prov: l.id, modello: '', tipo: 'primo-giro', testo: 'Prima foto di ' + l.nome + ': ' + l.n + ' modelli registrati (nessun confronto possibile)' });
    salvare.liste[l.id] = l.foto;
  }
  for (const p of pagine) {
    stato.push({ tipo: 'pagina', id: p.id, stato: p.stato, motivo: p.motivo });
    if (p.stato !== 'ok') continue;
    const prima = await deps.carica('pagina:' + p.id);
    const nome = NOMI_PAGINE[p.id] || p.id;
    if (prima && Array.isArray(prima.frasi) && prima.h !== p.h) {
      const d = confrontaFrasi(prima.frasi, p.frasi), taglia = x => '«' + x.slice(0, 160) + '»';
      if (d.nuove.length || d.tolte.length) variazioni.push({ sev: 'avviso', prov: nome, modello: '', tipo: 'pagina', testo: 'Sono cambiate frasi sui limiti o sui prezzi.' + (d.tolte.length ? ' Prima: ' + d.tolte.slice(0, 2).map(taglia).join(' ') : '') + (d.nuove.length ? ' Adesso: ' + d.nuove.slice(0, 2).map(taglia).join(' ') : '') });
    }
    salvare.pagine[p.id] = { h: p.h, len: p.len, frasi: p.frasi };
  }
  const ordine = { critico: 0, avviso: 1, info: 2 };
  variazioni.sort((a, b) => ordine[a.sev] - ordine[b.sev]);
  const gravita = variazioni.some(v => v.sev === 'critico') ? 'critico' : variazioni.some(v => v.sev === 'avviso') ? 'avviso' : 'ok';
  return { at: deps.now().toISOString(), gravita, stato, variazioni, salvare };
}
