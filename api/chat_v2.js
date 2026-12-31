export const config = { runtime: 'edge', maxDuration: 60 };
// chat_v2 — nuova chat a un solo ciclo, accanto a chat.js. IN PROVA: risponde solo ai Premium pieni; il sito non la usa.
// Parti: 1 ingresso · 2 contesto · 3 ciclo e strumenti (_lib/ciclo.js) · 4 motori · 5 controlli in codice (crisi, minori, farmaci, notizie gravi, numeri di telefono).
import { comuni as C } from './chat.js';
import { ciclo, REGOLE } from './_lib/ciclo.js';
import { textOf } from './_lib/careGuard.js';
import { drugFixedReply } from './_lib/drugGuard.js';
import { offersBlock } from './_lib/shopGuard.js';
import { itExpr, kwWeb } from './_lib/factsGuard.js';
import { newsFilter, isNewsQuestion } from './_lib/newsGuard.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
const json = (o, status) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

// ── 4. MOTORI ── strumenti:false = il motore non sa chiederli, entra solo come riserva
function motori(messages) {
  const foto = C.messagesHaveImage(messages), doc = C.hasAttachedDoc(messages), P = C.getProviders(process.env), per = n => P.find(p => p.name === n), out = [];
  const g = per('Groq'), ovh = per('OVH-Llama');
  if (foto) {
    if (g) out.push({ ...g, model: C.modelloVisivo() });
    if (ovh) for (const m of ['Qwen2.5-VL-72B-Instruct', 'Qwen3.8-27B']) out.push({ ...ovh, name: 'OVH-' + m, model: m, strumenti: false });
    const o = per('OpenRouter'); if (o) out.push(o);
    return out;
  }
  if (g) out.push(g, { ...g, name: 'Groq-20b', model: 'openai/gpt-oss-20b' });
  for (const n of ['Gemini', 'OpenRouter']) { const p = per(n); if (p && !(doc && p.noDocs)) out.push(p); }
  for (const n of ['OVH-Llama', 'OVH-DeepSeek']) { const p = per(n); if (p && !(doc && p.noDocs)) out.push({ ...p, strumenti: false }); }
  return out;
}
function chiama(m, messages, strumenti, scade, obbliga) {
  let max_tokens = 4096, msgs = messages;
  if (/^Groq/.test(m.name) && !C.messagesHaveImage(messages)) { const f = C.fitForGroq(messages, max_tokens); msgs = f.messages; max_tokens = f.maxTokens; }
  const body = { ...(m.extraBody || {}), model: m.model, messages: msgs, stream: true, max_tokens, temperature: 0.4, ...(/gpt-oss/.test(m.model) ? { reasoning_effort: 'low' } : {}), ...(strumenti ? { tools: strumenti, tool_choice: obbliga ? 'required' : 'auto' } : {}) };
  // fetchTimeout limita solo l'attesa della prima risposta; lo stream ha i suoi limiti in leggiStream
  return Promise.race([fetch(m.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...C.authHdr(m), ...(m.extraHeaders || {}) }, body: JSON.stringify(body) }), new Promise((_, no) => setTimeout(() => no(new Error('motore lento')), Math.max(1000, Math.min(12000, scade - Date.now()))))]);
}

// ── 3. STRUMENTI ── gli stessi di chat.js
const chiaveWeb = () => process.env.TAVILY_API_KEY || 'KEYLESS';
async function esegui(nome, arg) {
  if (nome === 'meteo') return await C.weatherOne(arg.split(',')[0]) || await C.tavilySearch('meteo ' + arg, chiaveWeb());
  if (nome === 'calcola') return arg + ' = ' + C.fmtCalc(C.calcEval(itExpr(arg))).replace('.', ',');
  if (nome === 'leggi_pagina') { const u = C.userUrlsOf(arg); return u.length ? await C.readUserUrls(u.slice(0, 1), chiaveWeb()) : ''; } // userUrlsOf scarta indirizzi interni
  if (nome === 'prezzi') { const o = await C.serperOffers(arg, process.env.SERPER_API_KEY); return offersBlock(o) || await C.tavilySearch('prezzo ' + arg, chiaveWeb()); }
  return await C.tavilySearch(arg, chiaveWeb());
}

export default async function handler(req) {
  // ── 1. INGRESSO ──
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });
  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
  if (await C.verifyPremiumToken(req) !== true) return json({ error: 'Versione in prova: accesso solo Premium.' }, 403);
  try { const a = await C.abuseLimiterPremium.limit(C.getClientIp(req)); if (a && a.success === false) return json({ error: 'Troppe richieste, aspetta un minuto.' }, 429); } catch {}
  let body; try { body = await req.json(); } catch { return json({ error: 'Richiesta non valida' }, 400); }
  const tutti = (Array.isArray(body.messages) ? body.messages : []).filter(m => m && ['system', 'user', 'assistant'].includes(m.role) && m.content);
  const storia = tutti.filter(m => m.role !== 'system').slice(-16);
  if (!storia.length || storia[storia.length - 1].role !== 'user') return json({ error: 'Manca il messaggio' }, 400);
  const messages = storia, ultimo = textOf(storia[storia.length - 1].content);

  return new Response(C.makeSSE(async send => {
    const t0 = Date.now(), pericolo = C.recentNeeds(messages).any, info = {};
    const emetti = t => { if (t) { acc += t; send({ type: 'token', token: t }); } }; let acc = '';
    // ── 5a. CONTROLLI PRIMA ── dose per un adulto: testo del foglietto, nessun modello
    const fisso = drugFixedReply(messages, C.chatCrisis(messages));
    if (fisso) { emetti(fisso); send({ type: 'done', v2: { fisso: 'farmaci', ms: Date.now() - t0 } }); return; }
    // ── 2. CONTESTO ──
    const ora = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const persona = tutti.filter(m => m.role === 'system').map(m => textOf(m.content)).join('\n\n').slice(0, 6000) || 'Sei AInstAIn, un assistente AI italiano: gentile, chiaro, concreto.';
    const sistema = persona + '\n\n' + REGOLE + '\n\nAdesso in Italia: ' + ora + '.' + C.helpNote(null, messages, ultimo) + (C.INJ_RE.test(ultimo) ? C.INJ_NOTE : '');
    // ── 5b. CONTROLLI MENTRE SCRIVE ── farmaci: tutta la risposta trattenuta; pericolo: frase per frase; notizie gravi: solo se nelle fonti
    let fonti = '', nf = null, notizie = '';
    const versa = t => { if (fonti) { if (!nf) nf = newsFilter(fonti, new Date(), emetti); nf.push(t); } else emetti(t); };
    const out = C.makeOut(C.outMode(messages, null), messages, null, versa);
    try {
      const r = await ciclo({
        sistema, storia, motori: motori(messages), esegui: async (n, a) => { const t = await esegui(n, a); if (t && n !== 'calcola') fonti += '\n' + t; return t; }, chiama,
        onTesto: t => out.push(t), onPasso: p => send({ type: 'meta', webSearchUsed: p.some(x => x.nome !== 'calcola'), passo: p }),
        scade: t0 + (pericolo ? 25000 : 52000), ripiego: () => !pericolo && kwWeb(ultimo) ? ultimo.slice(0, 200) : null, info,
        obbliga: !pericolo && !C.messagesHaveImage(messages) && isNewsQuestion(ultimo), // cronaca: prima si cerca, sempre
      });
      out.flush(); if (nf) { nf.flush(); if (nf.removed().length) { notizie = nf.removed().join(', '); emetti(nf.finish()); } }
      void r;
    } catch (e) {
      out.flush(); if (nf) nf.flush();
      if (pericolo) emetti(acc ? '' : C.fallbackHelpText(messages));
      else if (!acc) { send({ type: 'error', message: 'I motori sono occupati. Riprova tra un minuto.', detail: e.errori || [String(e.message)] }); return; }
      else emetti('\n\n(La risposta si è interrotta: scrivi «continua».)');
    }
    // ── 5c. CONTROLLI DOPO ── numeri di aiuto mancanti
    emetti(C.helpAppend(acc, messages, ''));
    send({ type: 'done', model: info.modello, provider: info.motore, webSearchUsed: !!fonti, v2: { ms: Date.now() - t0, giri: info.giri, strumenti: info.strumenti, ripiego: info.ripiego, errori: info.errori, tolte: notizie || undefined } });
  }), { status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' } });
}
