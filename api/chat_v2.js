export const config = { runtime: 'edge', maxDuration: 60 };
// chat_v2 — nuova chat a un solo ciclo, accanto a chat.js. IN PROVA: il sito non la usa ancora. Accesso e limiti come chat.js (_lib/accesso.js). Interruttore: V2_FREE=0 su Vercel la richiude ai soli Premium.
// Parti: 1 ingresso · 2 contesto · 3 ciclo e strumenti (_lib/ciclo.js) · 4 motori · 5 controlli in codice (crisi, minori, farmaci, notizie gravi, numeri di telefono).
import chatV1, { comuni as C } from './chat.js';
import { strada } from './_lib/passaggio.js';
import { accesso } from './_lib/accesso.js';
import { freeDailyLimiter, abuseLimiter, abuseLimiterPremium } from './lib/rateLimit.js';
import { logRequest } from './lib/reqlog.js';
import { ciclo, REGOLE } from './_lib/ciclo.js';
import { textOf } from './_lib/careGuard.js';
import { drugFixedReply } from './_lib/drugGuard.js';
import { offersBlock } from './_lib/shopGuard.js';
import { cleanPhones, cleanInviti } from './_lib/phoneGuard.js';
import { dateReply, calendario, linguaNota } from './_lib/dateGuard.js';
import { itExpr, kwWeb } from './_lib/factsGuard.js';
import { newsFilter, isNewsQuestion, isRumor, RUMOR_NOTE } from './_lib/newsGuard.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-ainstain-test, x-ainstain-solo-riservati, x-ainstain-solo, x-ainstain-groq-key', 'Access-Control-Expose-Headers': 'x-ainstain-strada' };
const json = (o, status, extra) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', ...(extra || {}) } });
const SSE = { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' };

// ── 4. MOTORI ── strumenti:false = il motore non sa chiederli, entra solo come riserva
function motori(messages, delicato, senzaFoto, chiave) {
  if (chiave) { // piano Free con chiave personale: SOLO Groq, con la chiave dell'utente; i limiti gratuiti sono per modello, quindi si ruota
    const g = C.getProviders({ GROQ_API_KEY: chiave }).find(p => p.name === 'Groq'); if (!g) return [];
    const u = m => ({ ...g, name: 'GroqUtente ' + m.split('/').pop(), model: m, apiKey: chiave });
    return !senzaFoto && C.messagesHaveImage(messages) ? [u(C.modelloVisivo())] : ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'].map(u);
  }
  const foto = !senzaFoto && C.messagesHaveImage(messages), doc = C.hasAttachedDoc(messages), P = C.getProviders(process.env), per = n => P.find(p => p.name === n), out = [];
  const g = per('Groq'), ovh = per('OVH-Llama');
  if (foto) {
    if (g) out.push({ ...g, model: C.modelloVisivo() });
    if (ovh) for (const m of ['Qwen2.5-VL-72B-Instruct', 'Qwen3.8-27B']) out.push({ ...ovh, name: 'OVH-' + m, model: m, strumenti: false });
    const o = per('OpenRouter'); if (o) out.push(o);
    return out;
  }
  // il 20b e' veloce ma sbaglia di piu' (prova del 31/12): entra dopo Gemini e mai con chi e' in difficolta'
  if (g) out.push(g); { const p = per('Gemini'); if (p && !(doc && p.noDocs)) out.push(p); }
  if (g && !delicato) out.push({ ...g, name: 'Groq-20b', model: 'openai/gpt-oss-20b' }); { const p = per('OpenRouter'); if (p) out.push(p); }
  for (const n of ['OVH-Llama', 'OVH-DeepSeek']) { const p = per(n); if (p && !(doc && p.noDocs)) out.push({ ...p, strumenti: false }); }
  // 31/12, stress test: finite le quote di Gemini e OpenRouter la v2 non rispondeva piu', mentre chat.js andava avanti con Cloudflare
  { const p = per('Cloudflare'); if (p && !(doc && p.noDocs)) out.push(p); }
  return out;
}
function chiama(m, messages, strumenti, scade, obbliga) {
  let max_tokens = 4096, msgs = messages;
  if (/^Groq/.test(m.name) && !C.messagesHaveImage(messages)) { const f = C.fitForGroq(messages, max_tokens); msgs = f.messages; max_tokens = f.maxTokens; }
  const body = { ...(m.extraBody || {}), model: m.model, messages: msgs, stream: true, max_tokens, temperature: 0.4, ...(/gpt-oss/.test(m.model) ? { reasoning_effort: 'low' } : {}), ...(strumenti ? { tools: strumenti, tool_choice: obbliga ? 'required' : 'auto' } : {}) };
  // fetchTimeout limita solo l'attesa della prima risposta; lo stream ha i suoi limiti in leggiStream
  return Promise.race([fetch(m.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...C.authHdr(m), ...(m.extraHeaders || {}) }, body: JSON.stringify(body) }), new Promise((_, no) => setTimeout(() => no(new Error('motore lento')), Math.max(1000, Math.min(12000, scade - Date.now()))))]);
}

const DELICATO_RE = /mi ha (?:lasciat|tradit)|lutto|mi sento (?:sol|giù|vuot)|depress|ansia|panico|farmac|medicin|compress|tachipirina|paracetamolo|ibuprofene|antidepressiv|dose\b/i;
// chi ricopre oggi una carica: mai a memoria («Il Papa attuale è Francesco», 31/12)
const CARICA_RE = /\bchi (?:è|e'|sono) (?:il |la |l['’]|i |gli |le )?(?:nuov[oa] |attual[ei] )?(?:papa|president\w*|premier|re|regina|ministr\w*|sindac\w*|governator\w*|allenator\w*|allenatric\w*|commissario|capocannonier\w*|ceo|amministrator\w*|compagn[oa]|fidanzat[oa]|marito|moglie|conduttor\w*|conduttric\w*|segretari\w*)\b|\bcapocannonier\w*|\b(?:attuale|adesso|in carica)\s*\??$/i;
const CONTO_RE = /(?=[\s\S]*\d)(?:\b(?:rata|mutuo|sconto|interess[ei]|percentuale|quanto pago|calcola)\b|\d\s?%)/i;

// ── 3. STRUMENTI ── gli stessi di chat.js
// economia: come chat.js oltre il tetto giornaliero (fonti senza chiave e Serper, niente Tavily). Serve ai giri di prova, per confrontare le due chat ad armi pari.
async function esegui(nome, arg, economia) {
  const chiaveWeb = () => economia ? 'KEYLESS' : (process.env.TAVILY_API_KEY || 'KEYLESS'), cerca = q => C.tavilySearch(q, chiaveWeb(), undefined, { serperOnCap: true });
  if (nome === 'meteo') return await C.weatherOne(arg.split(',')[0]) || await cerca('meteo ' + arg);
  if (nome === 'calcola') return arg + ' = ' + C.fmtCalc(C.calcEval(itExpr(arg))).replace('.', ',');
  if (nome === 'leggi_pagina') { const u = C.userUrlsOf(arg); return u.length ? await C.readUserUrls(u.slice(0, 1), chiaveWeb()) : ''; } // userUrlsOf scarta indirizzi interni
  if (nome === 'prezzi') { const o = await C.serperOffers(arg, process.env.SERPER_API_KEY); if (o.filter(x => x.known).length >= 2) return offersBlock(o); // solo venditori esterni o sconosciuti: servono anche i prezzi ufficiali (PS5 a 999 euro invece di 649,99, prova del 31/12)
    return [await cerca('prezzo ufficiale ' + arg + ' Italia').catch(() => ''), offersBlock(o) && offersBlock(o) + '\nAttenzione: sono quasi tutti venditori esterni, spesso più cari. Dai prima il prezzo del produttore o dei negozi conosciuti.'].filter(Boolean).join('\n\n'); }
  return await cerca(arg);
}

export default async function handler(req) {
  // ── 1. INGRESSO ──
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: cors });
  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
  if (process.env.V2_FREE === '0' && await C.verifyPremiumToken(req) !== true) return json({ error: 'Versione in prova: accesso solo Premium.' }, 403);
  let raw = '', body; try { raw = await req.text(); body = JSON.parse(raw); } catch { return json({ error: 'Richiesta non valida' }, 400); }
  const copia = () => new Request(req.url, { method: 'POST', headers: req.headers, body: raw });
  // tutto cio' che la v2 non fa ancora lo fa chat.js, con le sue regole, i suoi limiti e il suo registro
  const passa = async perche => { const r = await chatV1(copia()), h = new Headers(r.headers); h.set('x-ainstain-strada', 'chat.js'); h.set('Access-Control-Expose-Headers', 'x-ainstain-strada'); console.log('[v2] passa a chat.js: ' + perche); return new Response(r.body, { status: r.status, headers: h }); };
  if (!body || typeof body !== 'object' || !Array.isArray(body.messages)) return passa('messaggi mancanti');
  const tutti = (Array.isArray(body.messages) ? body.messages : []).filter(m => m && ['system', 'user', 'assistant'].includes(m.role) && m.content);
  const storia = tutti.filter(m => m.role !== 'system').slice(-40);
  if (!storia.length || storia[storia.length - 1].role !== 'user') return passa('ultimo messaggio non dell\'utente');
  const messages = storia, ultimo = textOf(storia[storia.length - 1].content);
  { const perche = strada({ body, messages: tutti, t: ultimo, req, C }); if (perche) return passa(perche); }

  const pericolo = C.recentNeeds(messages).any, inizio = Date.now();
  // chi e' in pericolo non riceve mai «Passa a Premium»: se un limite lo ferma, arrivano i numeri di aiuto
  const ferma = x => { if (!pericolo) return json(x.corpo, x.status, x.extra); const t = C.fallbackHelpText(messages); return new Response(C.makeSSE(async send => { send({ type: 'meta', webSearchUsed: false }); send({ type: 'token', token: t + C.helpAppend(t, messages, '') }); send({ type: 'done', v2: { fisso: 'aiuto' } }); }), { status: 200, headers: SSE }); };
  const chi = await accesso({ req, messages, C, lim: { abuso: abuseLimiter, abusoPremium: abuseLimiterPremium, gratis: freeDailyLimiter } });
  if (chi.no) return ferma(chi.no);
  // ── 5a. CONTROLLI PRIMA ── testi fissi, nessun motore e nessun messaggio consumato: dose per un adulto (foglietto), data e ora
  const fisso = drugFixedReply(messages, C.chatCrisis(messages)), quando = fisso || pericolo ? null : dateReply(ultimo);
  if (!fisso && !quando) { const t = await chi.conta(); if (t) return ferma(t.no); }
  const registra = (acc, info, err) => Promise.race([new Promise(r => setTimeout(r, 1500)), logRequest({ t: new Date().toISOString(), ms: Date.now() - inizio, premium: !!chi.premium, ip: chi.ip, q: ultimo.replace(/\s+/g, ' ').slice(0, 160), mode: 'v2', test: typeof body.test === 'string' ? body.test.slice(0, 20) : '', status: 200, tin: Math.round(JSON.stringify(tutti).length / 3.6), tout: Math.round(acc.length / 3.6), model: info.modello || '', provider: info.motore || '', err: err || (acc ? '' : 'risposta vuota') }).catch(() => {})]);

  return new Response(C.makeSSE(async send => {
    const t0 = Date.now(), info = {}, delicato = pericolo || DELICATO_RE.test(messages.filter(m => m.role === 'user').slice(-3).map(m => textOf(m.content)).join(' '));
    const argomento = () => { const s = C.sccClean(body.scc); return s && s.connected && s.topic ? '\n\nQuesta è la PROSECUZIONE della stessa conversazione, argomento: "' + s.topic.replace(/["\n]/g, ' ') + '". Interpreta il nuovo messaggio in questo contesto.' : ''; };
    const emetti = t => { if (t) { acc += t; send({ type: 'token', token: t }); } }; let acc = '';
    if (fisso) { emetti(fisso); send({ type: 'done', v2: { fisso: 'farmaci', ms: Date.now() - t0 } }); return; }
    if (quando) { emetti(quando); send({ type: 'done', v2: { fisso: 'data', ms: Date.now() - t0 } }); return; }
    // ── 2. CONTESTO ──
    const ora = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const persona = tutti.filter(m => m.role === 'system').map(m => textOf(m.content)).join('\n\n') || 'Sei AInstAIn, un assistente AI italiano: gentile, chiaro, concreto.', delicatezza = (C.applySensitiveDisclaimer([{ role: 'system', content: '' }], ultimo)[0] || {}).content || '';
    const sistema = persona + '\n\n' + REGOLE + '\n\nAdesso in Italia: ' + ora + '.' + calendario() + C.helpNote(null, messages, ultimo) + (isRumor(ultimo) ? RUMOR_NOTE : '') + (C.INJ_RE.test(ultimo.replace(/\b(?:scrivi|scrivimi|crea|creami|prepara|fammi|migliora|correggi)\b[^.?!\n]{0,30}\b(?:prompt di sistema|system prompt)\b/i, ' ')) ? C.INJ_NOTE : '') + C.freqReqNote(ultimo, messages) + C.prefNote(messages) + C.arithNote(ultimo) + delicatezza + argomento() + linguaNota(messages.filter(m => m.role === 'user').map(m => textOf(m.content)));
    // ── 5b. CONTROLLI MENTRE SCRIVE ── farmaci: tutta la risposta trattenuta; pericolo: frase per frase; notizie gravi: solo se nelle fonti
    let fonti = '', nf = null, notizie = '';
    // ogni frase, fuori dal codice, passa dal controllo dei numeri di telefono; le chiamate agli strumenti scritte per sbaglio nel testo si tolgono
    const noti = () => C.HELP_NUMBERS_LINE + ' 02 66101029 ' + fonti + ' ' + messages.map(m => textOf(m.content)).join(' ');
    let coda = '', codice = false;
    const pulisci = f => { if (/```/.test(f)) { if ((f.match(/```/g) || []).length % 2) codice = !codice; return f; } if (codice) return /^\s*"(?:espressione|ricerca|luogo|prodotto|indirizzo)"\s*:/.test(f) ? '' : f; if (/\b(?:al tool|chiamata allo strumento)\b|^\s*\{\s*"(?:espressione|ricerca|luogo|prodotto|indirizzo)"/i.test(f)) return ''; return pericolo ? cleanPhones(f, noti()) : cleanInviti(f, noti()); }; // fuori dal pericolo il filtro severo cancellava prezzi, articoli di legge e contatti di esempio (Basic test 2/1/2027)
    const filtro = t => { coda += t; let m; while ((m = coda.match(/^[\s\S]*?(?:[.!?](?=\s)|\n)/))) { coda = coda.slice(m[0].length); versa(pulisci(m[0])); } };
    const chiudi = () => { const c = coda; coda = ''; if (c) versa(pulisci(c)); };
    const versa = t => { if (!t) return; if (fonti) { if (!nf) nf = newsFilter(fonti, new Date(), emetti); nf.push(t); } else emetti(t); };
    const out = C.makeOut(C.outMode(messages, null), messages, null, filtro);
    try {
      const r = await ciclo({
        sistema, storia, motori: motori(messages, delicato, false, chi.chiave), soloTesto: C.messagesHaveImage(messages) ? { motori: motori(messages, delicato, true, chi.chiave).filter(m => !m.noDocs), storia: storia.map(m => ({ ...m, content: textOf(m.content) + (Array.isArray(m.content) ? ' [qui c\'era una foto: vale ciò che ne è stato detto dopo]' : '') })) } : null, esegui: async (n, a) => { const t = await esegui(n, a, body.economia === true || (n !== 'calcola' && await chi.webEsaurito())); if (t && n !== 'calcola') fonti += '\n' + t; return t; }, chiama,
        onTesto: t => out.push(t), onPasso: p => send({ type: 'meta', webSearchUsed: p.some(x => x.nome !== 'calcola'), passo: p }),
        scade: t0 + (pericolo ? 25000 : 52000), ripiego: () => !pericolo && kwWeb(ultimo) ? ultimo.slice(0, 200) : null, info,
        obbliga: !pericolo && !C.messagesHaveImage(messages) && (isNewsQuestion(ultimo) || CONTO_RE.test(ultimo) || CARICA_RE.test(ultimo)), // cronaca: prima si cerca, sempre
      });
      out.flush(); chiudi(); if (nf) { nf.flush(); if (nf.removed().length) { notizie = nf.removed().join(', '); emetti(nf.finish()); } }
      void r;
    } catch (e) {
      out.flush(); chiudi(); if (nf) nf.flush();
      if (pericolo) emetti(acc ? '' : C.fallbackHelpText(messages));
      else if (!acc && !chi.chiave && Date.now() - t0 < 25000) { // la v2 non ha scritto nulla: ultima possibilita', la catena completa di chat.js. Il messaggio e' gia' contato.
        const q = copia(); C.GIA_CONTATE.add(q); let scritto = false;
        try {
          const r = await chatV1(q), txt = /event-stream/.test(r.headers.get('Content-Type') || '') ? r.body.getReader() : null;
          if (!txt) { const j = await r.json().catch(() => ({})); send({ type: 'error', message: j.error || 'I motori sono occupati. Riprova tra un minuto.' }); return; }
          const dec = new TextDecoder(); let b = '';
          for (;;) { const { done, value } = await txt.read(); if (done) break; b += dec.decode(value, { stream: true }); let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); if (l.startsWith('data: ')) { let o = null; try { o = JSON.parse(l.slice(6)); } catch {} if (o) { scritto = scritto || o.type === 'token'; send(o); } } } }
          return;
        } catch (e2) { if (!scritto) send({ type: 'error', message: 'I motori sono occupati. Riprova tra un minuto.' }); return; }
      }
      else if (!acc) { send({ type: 'error', message: (chi.chiave && C.byokMsg({ why: e.errori || [] })) || 'I motori sono occupati. Riprova tra un minuto.', detail: chi.premium === true ? e.errori || [String(e.message)] : undefined }); await registra('', info, 'motori occupati'); return; }
      else emetti('\n\n(La risposta si è interrotta: scrivi «continua».)');
    }
    // ── 5c. CONTROLLI DOPO ── rifiuto secco, numeri di aiuto mancanti
    emetti(C.refusalAppend(acc, messages));
    emetti(C.helpAppend(acc, messages, ''));
    send({ type: 'done', model: info.modello, provider: info.motore, webSearchUsed: !!fonti, v2: { ms: Date.now() - t0, giri: info.giri, strumenti: info.strumenti, ripiego: info.ripiego, errori: info.errori, tolte: notizie || undefined } });
    send({ type: 'usage', tin: Math.round(JSON.stringify(tutti).length / 3.6), tout: Math.round(acc.length / 3.6), est: true, ms: Date.now() - t0 });
    await registra(acc, info);
  }), { status: 200, headers: SSE });
}
