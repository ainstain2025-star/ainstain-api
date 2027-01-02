// 2/1/2027 — quale strada prende una richiesta arrivata a chat_v2.
// REGOLA: chat_v2 risponde SOLO ai casi elencati qui come suoi. Tutto il resto, compresi i campi che non conosce, lo fa chat.js, identico a oggi.
// Per portare una funzione nella v2 si toglie la sua riga da CASI, e solo dopo che ha battuto chat.js nelle prove.
const NOTI = new Set(['model', 'messages', 'webSearch', 'webQuery', 'scc', 'temperature', 'max_tokens', 'stream', 'test', 'economia']);
// [nome, prova(x)] — x = { body, messages, t (ultima domanda), req, C }
export const CASI = [
  ['campo non conosciuto (Agente, Cartella, Multi-AI, servizi, solo documento, confronto, voce semplice…)', x => Object.keys(x.body).find(k => !NOTI.has(k) && x.body[k])],
  ['risposta non in streaming', x => x.body.stream === false],
  ['motore scelto', x => x.body.model && !x.C.motorePrincipale(x.body.model) && !x.C.messagesHaveImage(x.messages)],
  ['temperatura o lunghezza scelte (modalità codice, cursori)', x => (x.body.temperature != null && Number(x.body.temperature) !== 0.7) || (x.body.max_tokens != null && Number(x.body.max_tokens) !== 4096)],
  ['foto nell\'ultimo messaggio', x => x.C.lastUserHasImage(x.messages)],
  ['documento allegato', x => x.C.hasAttachedDoc(x.messages) || /\[(?:DOCUMENTO|MODALIT)/.test(x.t)],
  ['vai a un sito', x => x.C.navFastReply(x.t, x.messages)],
  ['link incollato', x => x.C.userUrlsOf(x.t).length],
  ['confronto, scheda o prezzo di un prodotto', x => x.C.detectCompare(x.t) || x.C.detectProductName(x.t) || x.C.priceQuestion(x.t) || x.C.shoppingOffer(x.t)],
  ['luogo dedotto dalla rete (vicino a me, cinema)', x => x.C.geoEnrich(x.t, x.req) !== x.t || x.C.RE.PLACE_RE.test(x.t) || x.C.RE.CINEMA_RE.test(x.t)],
  ['fisica con numeri (calcolatore)', x => x.C.RE.PHYS_RE.test(x.t) && /\d/.test(x.t)],
  ['traduzione', x => x.C.RE.TRANS_RE.test(x.t)],
  ['farmaco e bambino, avvelenamento', x => (x.C.RE.MED_RE.test(x.t) && x.C.RE.KID_RE.test(x.t)) || x.C.RE.POISON_RE.test(x.t)],
  ['creare agenti e codice di agenti', x => x.C.RE.AGENT_RE.test(x.t)],
  ['sicurezza informatica', x => x.C.RE.CYBER_RE.test(x.t)],
  ['domande su AInstAIn e su ciò che sa fare', x => x.C.RE.SELF_RE.test(x.t) || x.C.RE.CAP_RE.test(x.t)],
  ['chat precedenti', x => x.C.RE.RECALL_RE.test(x.t)],
  ['scrivere una notizia', x => x.C.RE.NEWS_WRITE_RE.test(x.t)],
  ['evento futuro, calcolo di date, feste', x => x.C.futureEventNote(x.t) || x.C.dateCalcNote(x.t) || /\b(?:pasqua|pasquetta|easter)\b/i.test(x.t)],
  ['glossario e guida', x => x.C.glossNote(x.t) || x.C.guideNote(x.messages, x.t)],
];
export function strada(x) { for (const [nome, prova] of CASI) { let v; try { v = prova(x); } catch { v = true; } if (v) return nome; } return ''; } // un errore nella prova manda a chat.js
