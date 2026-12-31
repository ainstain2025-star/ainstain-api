// api/teslai-status.js — TeslAI: pagina di stato riservata al proprietario (28 dic 2026)
// /api/teslai-status?key=VISITS_ADMIN_KEY                → pagina
// /api/teslai-status?key=VISITS_ADMIN_KEY&format=json    → gli stessi dati in JSON
// Mostra: i motori del catalogo con limiti e orario di azzeramento, il consumo di oggi contro i tetti, le variazioni rilevate dallo
// scanner notturno e l'esito dell'ultima scansione. Solo lettura: non cambia nulla nel chatbot. Le chiavi non compaiono mai.
export const config = { runtime: 'edge' };

import { redisPipeline, LOG_KEY } from './lib/reqlog.js';
import { CHIAVE_LISTA, riassunto } from '../teslai/ombra.js';
import { CATALOG } from '../teslai/catalog.js';
import { prossimoAzzeramento, testoRipristino } from '../teslai/reset.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = v => Number(v || 0).toLocaleString('it-IT');
const CF_IN = 31818 / 1e6, CF_OUT = 68182 / 1e6; // neuron per token, gpt-oss-120b

function consumoDiOggi(righe, oggi) {
  const ent = {};
  for (const r of righe) {
    if (String(r.t || '').slice(0, 10) !== oggi || !r.prov) continue;
    const nome = r.prov + (r.model ? ' · ' + String(r.model).replace(/^@cf\//, '').replace(/^openai\//, '') : '');
    const e = ent[nome] || (ent[nome] = { nome, prov: r.prov, model: r.model || '', req: 0, tin: 0, tout: 0, err: 0 });
    e.req++; e.tin += r.tin || 0; e.tout += r.tout || 0; if (r.err) e.err++;
  }
  return Object.values(ent).sort((a, b) => b.req - a.req);
}

// Percentuale di tetto usata (solo dove il tetto è noto). Token = stima del registro (non conta il ragionamento nascosto): è un MINIMO.
function percentuali(consumi) {
  const out = [];
  for (const e of consumi) {
    if (/^Groq/.test(e.prov)) {
      const lim = (CATALOG.find(c => c.id === 'groq').limiti.find(l => e.model && l.modello === e.model)) || CATALOG.find(c => c.id === 'groq').limiti[0];
      out.push({ nome: e.nome, voci: [{ k: 'richieste', usato: e.req, tetto: lim.rpd }, { k: 'token', usato: e.tin + e.tout, tetto: lim.tpd }] });
    } else if (/^Cloudflare/.test(e.prov)) {
      out.push({ nome: e.nome, voci: [{ k: 'neuron (stima)', usato: Math.round(e.tin * CF_IN + e.tout * CF_OUT), tetto: 10000 }] });
    } else if (/^OpenRouter/.test(e.prov)) {
      out.push({ nome: e.nome, voci: [{ k: 'richieste', usato: e.req, tetto: 50 }] });
    }
  }
  return out;
}

export default async function handler(req) {
  const u = new URL(req.url), env = process.env;
  const admin = env.VISITS_ADMIN_KEY || '';
  if (!admin || (u.searchParams.get('key') || '') !== admin) return new Response('Non autorizzato', { status: 401 });

  const ora = new Date(), oggi = ora.toISOString().slice(0, 10);
  let righe = [], variazioni = [], ultima = null, errore = '', ombra = [];
  try {
    const r = await redisPipeline([['LRANGE', LOG_KEY, '0', '1999'], ['LRANGE', 'teslai:changes', '0', '59'], ['GET', 'teslai:lastscan'], ['LRANGE', CHIAVE_LISTA, '0', '2999']]);
    righe = ((r[0] && r[0].result) || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
    variazioni = ((r[1] && r[1].result) || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
    ombra = ((r[3] && r[3].result) || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(x => x && !x.test);
    ultima = r[2] && r[2].result ? JSON.parse(r[2].result) : null;
  } catch (e) { errore = e.message; }

  const consumi = consumoDiOggi(righe, oggi), perc = percentuali(consumi);
  const motori = CATALOG.map(c => {
    const g = c.azzeramento && c.azzeramento.giorno;
    const p = g && g !== 'ignoto' && g !== 'una-tantum' ? prossimoAzzeramento(g, ora, { certo: c.azzeramento.certo }) : null;
    return { ...c, prossimo: p && p.at ? p.at.toISOString() : null, prossimoTesto: p && p.at ? testoRipristino(p.at, p.certo, ora) : (g === 'una-tantum' ? 'non si azzera (credito che finisce)' : 'non verificato') };
  });

  if (u.searchParams.get('format') === 'json') {
    return new Response(JSON.stringify({ at: ora.toISOString(), motori, consumiOggi: consumi, percentuali: perc, variazioni, ultimaScansione: ultima, ombra: riassunto(ombra), ombraUltime: ombra.slice(0, 50), errore }, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  const statoCol = { attivo: '#1f7a3a', spento: '#666', candidato: '#8a6d00', disattivato: '#8a2a2a' };
  const sevCol = { critico: '#b3261e', avviso: '#b07a00', info: '#4a6fa5' };
  const bar = (p) => '<div class="bar ' + (p >= 100 ? 'r' : p >= 70 ? 'a' : 'v') + '"><i style="width:' + Math.min(100, p) + '%"></i></div> <small>' + p + '%</small>';
  const lim = (c) => c.limiti.map(l => '<div><code>' + esc(l.modello) + '</code> ' + [l.rpm != null ? l.rpm + '/min' : '', l.rpd != null ? l.rpd + '/giorno' : '', l.tpm != null ? n0(l.tpm) + ' tok/min' : '', l.tpd != null ? n0(l.tpd) + ' tok/giorno' : '', l.neuronGiorno != null ? n0(l.neuronGiorno) + ' neuron/giorno' : '', l.nota || ''].filter(Boolean).join(' · ') + '</div>').join('') || '<small>—</small>';

  const html = '<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TeslAI — stato</title>' +
    '<style>body{font:14px system-ui,sans-serif;margin:16px;color:#1c2333;background:#fbfbf8}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px}small,.m{color:#5a6478}code{background:#eef0f5;padding:1px 5px;border-radius:4px;font-size:12px}' +
    'table{border-collapse:collapse;width:100%;background:#fff}td,th{border-bottom:1px solid #e1e4ec;padding:6px 8px;text-align:left;vertical-align:top}th{background:#14213d;color:#fff;font-weight:600}td.n{text-align:right;white-space:nowrap}' +
    '.pill{color:#fff;padding:2px 9px;border-radius:12px;font-weight:700;font-size:12px}.bar{display:inline-block;vertical-align:middle;height:10px;width:110px;background:#e8ebf2;border-radius:5px;overflow:hidden}.bar i{display:block;height:100%}.v i{background:#2e8b57}.a i{background:#e0a21a}.r i{background:#c0392b}' +
    '.box{background:#fff;border:1px solid #e1e4ec;border-radius:10px;padding:10px 14px;margin:8px 0}.w{background:#fff6e0;border-color:#e0a21a}@media(max-width:700px){td,th{padding:4px}}</style></head><body>' +
    '<h1>TeslAI — stato dei motori</h1><small>Aggiornato ' + esc(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'medium' }).format(ora)) + ' (ora italiana). Fase 1: solo lettura, non influenza ancora le scelte del chatbot.</small>' +
    (errore ? '<div class="box w">Registro non raggiungibile: ' + esc(errore) + '</div>' : '') +
    '<h2>Ultima scansione notturna</h2><div class="box">' + (ultima ? esc(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' }).format(new Date(ultima.at))) + ' — gravità <b>' + esc(ultima.gravita) + '</b>, ' + n0(ultima.variazioni) + ' variazioni. ' + (ultima.stato || []).filter(s => s.stato !== 'ok').map(s => '<div class="m">' + esc(s.nome || s.id) + ': ' + esc(s.stato) + (s.motivo ? ' (' + esc(s.motivo) + ')' : '') + '</div>').join('') : 'Nessuna scansione ancora: la prima arriva con il prossimo giro notturno, oppure si lancia a mano con teslai-scan.') + '</div>' +
    (() => { const o = riassunto(ombra); return '<h2>TeslAI in ombra (osserva, non sceglie)</h2><div class="box">' + (o.totale ? 'Risposte osservate: <b>' + n0(o.totale) + '</b> dal ' + esc(String(o.dal).slice(0, 10)) +
      '<br>Avrebbe scelto meglio (evitando un tentativo a vuoto): <b>' + n0(o.meglio) + '</b>, circa ' + n0(Math.round(o.msEvitabili / 1000)) + ' secondi di attesa risparmiati in tutto<br>Stessa scelta della catena: ' + n0(o.uguale) + ' (più ' + n0(o['uguale-ko']) + ' in cui il motore non ha risposto)<br>Avrebbe sbagliato: ' + n0(o.sbagliato) +
      '<br>Non giudicabile (il motore scelto non è stato provato): ' + n0(o.ignoto) + '<br>Tutti i motori in pausa: ' + n0(o['tutti-fermi']) + '<br>Richieste rimaste senza risposta: ' + n0(o.senzaRisposta) : 'Nessuna risposta osservata finora.') + '</div>'; })() +
    '<h2>Variazioni rilevate</h2>' + (variazioni.length ? '<table><tr><th>Quando</th><th>Gravità</th><th>Fornitore · modello</th><th>Cosa è cambiato</th></tr>' + variazioni.map(v => '<tr><td>' + esc(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' }).format(new Date(v.at))) + '</td><td><span class="pill" style="background:' + (sevCol[v.sev] || '#666') + '">' + esc(v.sev) + '</span></td><td>' + esc(v.prov) + (v.modello ? ' · <code>' + esc(v.modello) + '</code>' : '') + '</td><td>' + esc(v.testo) + '</td></tr>').join('') + '</table>' : '<div class="box m">Nessuna variazione registrata.</div>') +
    '<h2>Consumo di oggi (giorno UTC ' + esc(oggi) + ') contro i tetti</h2>' + (perc.length ? '<table><tr><th>Motore</th><th>Voce</th><th class="n">Usato</th><th class="n">Tetto</th><th>Quota</th></tr>' + perc.map(p => p.voci.map((v, i) => '<tr>' + (i === 0 ? '<td rowspan="' + p.voci.length + '">' + esc(p.nome) + '</td>' : '') + '<td>' + esc(v.k) + '</td><td class="n">' + n0(v.usato) + '</td><td class="n">' + n0(v.tetto) + '</td><td>' + bar(Math.round(100 * v.usato / v.tetto)) + '</td></tr>').join('')).join('') + '</table><small>Token = stima del registro (non conta il ragionamento nascosto né le chiamate multiple): i valori reali sono più alti, quindi la percentuale è un MINIMO.</small>' : '<div class="box m">Nessun consumo registrato oggi per motori con tetto noto.</div>') +
    '<h2>Motori nel catalogo</h2><table><tr><th>Motore</th><th>Stato</th><th>Limiti (piano gratuito)</th><th>Si azzera</th><th>Dati usati per addestrare?</th></tr>' +
    motori.map(c => '<tr><td><b>' + esc(c.nome) + '</b><br><small>' + esc(c.regione) + ' · verificato ' + esc(c.verificato) + '</small></td><td><span class="pill" style="background:' + (statoCol[c.stato] || '#666') + '">' + esc(c.stato) + '</span></td><td>' + lim(c) + '<small>' + esc(c.note) + '</small></td><td>' + esc(c.prossimoTesto) + (c.azzeramento && c.azzeramento.certo === false ? '<br><small>' + esc(c.azzeramento.nota) + '</small>' : '') + '</td><td>' + esc(c.addestra) + '<br><small>' + esc(c.privacy) + '</small></td></tr>').join('') + '</table>' +
    '</body></html>';
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
