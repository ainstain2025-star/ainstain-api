// teslai/ombra.js — TeslAI in ombra (30 dic 2026). Registra quale motore TeslAI AVREBBE scelto e com'e' andata con la catena fissa.
// NON cambia la risposta all'utente. Copre solo la chat normale in streaming (non Agente, Multi-AI, Cartella, ne' le chiavi degli utenti).
// Non salva mai il testo delle domande. Interruttore: TESLAI_OMBRA=0 su Vercel.
export const CHIAVE_STATO = 'teslai:ombra:stato', CHIAVE_LISTA = 'teslai:ombra:lista';

// Punteggio di partenza: segue l'ordine della catena di oggi, NON e' una misura di qualita'. Da sostituire con le nostre prove.
const BASE = { 'Groq': 10, 'Cloudflare': 9, 'OVH-DeepSeek': 8, 'OVH-Llama': 8, 'Gemini': 7, 'Scaleway': 7, 'OpenRouter': 4 };
const PAUSA_429 = 60e3, PAUSA_GUASTO = 5 * 60e3, PAUSA_QUOTA = 3600e3;

// Da chiamare per ogni tentativo. Senza traccia non fa nulla.
export function tentativo(lim, motore, modello) {
  const tr = lim && lim.trace, t0 = Date.now();
  if (!tr) return { primo() {}, ok() {}, ko() {} };
  const a = { m: motore, mod: modello, ms: 0, primo: null, esito: '' };
  tr.push(a);
  const fine = e => { if (!a.esito) { a.esito = e; a.ms = Date.now() - t0; } };
  return { primo() { if (a.primo == null) a.primo = Date.now() - t0; }, ok() { fine('ok'); }, ko(p) { fine(tipoErrore(p)); } };
}
export function tipoErrore(x) {
  const s = String(x || '');
  if (/per day|\bTPD\b|\bRPD\b|daily|free-models-per-day|neurons|quota/i.test(s)) return 'quota';
  if (/429|503|sovraccarico|rate.?limit/i.test(s)) return '429';
  if (/silenzio|abort|timeout/i.test(s)) return 'lento';
  return 'errore';
}

// Sceglie il motore guardando solo lo stato PRIMA di questa richiesta. null = tutti in pausa.
export function scegli(candidati, stato, ora = Date.now()) {
  let best = null;
  for (const m of new Set(candidati)) {
    const s = stato[m] || {};
    if (s.pausa && s.pausa > ora) continue;
    const affid = ((s.ok || 0) + 4) / ((s.ok || 0) + (s.ko || 0) + 5);
    const lent = Math.min(3, (s.primo || 2000) / 4000);
    const p = (BASE[m] || 5) * affid - lent;
    if (!best || p > best.p) best = { m, p };
  }
  return best ? best.m : null;
}

// Dopo ogni richiesta: affidabilita' recente (i vecchi dati pesano sempre meno), velocita', pausa dopo un errore.
export function aggiorna(stato, tentativi, ora = Date.now()) {
  const out = {};
  for (const a of tentativi) {
    const s = { ...(out[a.m] || stato[a.m] || {}) };
    s.ok = +((s.ok || 0) * 0.95 + (a.esito === 'ok' ? 1 : 0)).toFixed(3);
    // 429 e quota finita non dicono che il motore e' cattivo: ci pensa la pausa
    s.ko = +((s.ko || 0) * 0.95 + (a.esito === 'lento' || a.esito === 'errore' ? 1 : 0)).toFixed(3);
    if (a.esito === 'ok') { s.pausa = 0; if (a.primo != null) s.primo = Math.round(s.primo ? s.primo * 0.8 + a.primo * 0.2 : a.primo); }
    else s.pausa = ora + (a.esito === 'quota' ? PAUSA_QUOTA : a.esito === '429' ? PAUSA_429 : PAUSA_GUASTO);
    out[a.m] = s;
  }
  return out;
}

// Verdetto onesto: se il motore scelto non e' stato provato davvero, l'esito e' "ignoto", non un successo.
export function confronta(scelta, tentativi) {
  const i = tentativi.findIndex(a => a.esito === 'ok');
  const usato = i < 0 ? null : tentativi[i].m;
  const persi = tentativi.slice(0, i < 0 ? tentativi.length : i).reduce((n, a) => n + a.ms, 0);
  const suo = tentativi.filter(a => a.m === scelta);
  let v;
  if (!scelta) v = usato ? 'sbagliato' : 'tutti-fermi';
  else if (!suo.length) v = 'ignoto';
  else if (scelta === tentativi[0].m) v = tentativi[0].esito === 'ok' ? 'uguale' : 'uguale-ko';
  else v = suo.some(a => a.esito === 'ok') ? 'meglio' : 'sbagliato';
  return { usato, persi, v };
}

export async function registraOmbra(info, pipeline) {
  try {
    const tr = (info.trace || []).filter(a => a.esito);
    if (process.env.TESLAI_OMBRA === '0' || !tr.length || tr.some(a => /^GroqUtente/.test(a.m))) return;
    const r = await pipeline([['HGETALL', CHIAVE_STATO]]);
    const arr = (r && r[0] && r[0].result) || [], stato = {};
    for (let i = 0; i + 1 < arr.length; i += 2) { try { stato[arr[i]] = JSON.parse(arr[i + 1]); } catch {} }
    const inizio = Date.now() - tr.reduce((n, a) => n + a.ms, 0);
    const scelta = scegli(info.cand || [], stato, inizio), c = confronta(scelta, tr);
    const riga = { t: new Date().toISOString(), scelta, ...c, test: info.test ? 1 : undefined, prove: tr.map(a => [a.m, a.esito, a.ms, a.primo]) };
    const agg = Object.entries(aggiorna(stato, tr)).flatMap(([k, s]) => [k, JSON.stringify(s)]);
    await pipeline([['HSET', CHIAVE_STATO, ...agg], ['LPUSH', CHIAVE_LISTA, JSON.stringify(riga)], ['LTRIM', CHIAVE_LISTA, '0', '2999'], ['EXPIRE', CHIAVE_LISTA, String(30 * 86400)]]);
  } catch (e) { console.log('[teslai-ombra] ignorato:', e && e.message); }
}

export function riassunto(righe) {
  const o = { totale: righe.length, uguale: 0, 'uguale-ko': 0, meglio: 0, sbagliato: 0, ignoto: 0, 'tutti-fermi': 0, senzaRisposta: 0, msEvitabili: 0, dal: righe.length ? righe[righe.length - 1].t : null };
  for (const r of righe) { o[r.v] = (o[r.v] || 0) + 1; if (!r.usato) o.senzaRisposta++; if (r.v === 'meglio') o.msEvitabili += r.persi || 0; }
  return o;
}
