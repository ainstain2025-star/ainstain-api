// 2026-12-31 — Regole sui dati vivi e sui numeri, raccolte dall'ispezione di chat.js. Funzioni pure, nessuna rete.
const A = 'a-zà-ÿ';
const w = (s, f = 'i') => new RegExp('(?<![' + A + '])(?:' + s + ')(?![' + A + '])', f);

// ── METEO ──
const WX = w("meteo|previsioni|che tempo|com['’]è il tempo|come sarà il tempo|tempo (?:a|ad|di|per|su|in)|piov[a-zà-ÿ]*|pioggia|temperatur[a-zà-ÿ]*|ombrello|nevic[a-zà-ÿ]*|neve|weather|forecast");
const WX_FORTE = w("meteo|che tempo (?:fa|far[àa]|c['’]è|ci sar[àa])|previsioni del tempo|com['’]è il tempo|come sar[àa] il tempo|piove|piover[àa]|nevica|nevicher[àa]|ombrello|weather|forecast");
const WX_NO = w('quanto tempo|tempo di (?:percorrenza|viaggio|volo|cottura|attesa|consegna|lettura|reazione|guerra|lavorazione|ricarica)|tempo (?:di|per) [a-z]+(?:are|ere|ire)|previsioni (?:del|dello|della|dei|delle|di|sul|sulla|per il|per la|per i)?\\s*(?:pil|vendite?|borsa|mercat[oi]|econom[a-z]*|inflazion[a-z]*|bitcoin|tass[oi]|elezion[a-z]*|fatturat[a-z]*|bilanci[a-z]*|prezz[oi])');
export const isWeather = q => WX.test(String(q || '')) && (WX_FORTE.test(String(q || '')) || !WX_NO.test(String(q || '')));
export const weatherOnly = q => WX_FORTE.test(String(q || '')) && !WX_NO.test(String(q || '')) && !/(?:negoz|sciopero|tren[oi]|event[oi]|concert|apert[oi]|volo|voli|partita|mostra|ristorant|cosa fare|dove andare)/i.test(String(q || ''));
const NON_LUOGO = /^(?:oggi|domani|dopodomani|stasera|stanotte|stamattina|adesso|ora|week|weekend|settimana|mese|quest[aoei]|prossim[aoei]|nei|nel|nella|per|fine|qui|qua|zona|casa|centro|citt[àa]|me|noi|vicino|dell[aeo]|dei|del|sera|mattina|pomeriggio|notte|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|giorn[oi]|ore|fa|far[àa]|sar[àa]|previst[oa]|brutto|bello|attuale|aggiornat[oaei]|in|a|di|su|e|il|la|lo|le|i|gli|un|una|che|se|del tempo|tempo|pranzo|cena|piedi|domicilio|tutt[aoei]|poch[ei]|dove|quando|come|per favore|grazie)$/i;
// Luogo scritto in minuscolo dopo «meteo…» o in fondo («meteo gragnano domani», «che tempo fa a salerno?»)
export function placeLoose(q) {
  const t = String(q || '').split(' — ')[0].replace(/[?!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
  const m = /(?:^|\s)(?:meteo|previsioni(?: del tempo)?|tempo (?:fa|far[àa]|c['’]è|ci sar[àa])(?: domani| oggi| dopodomani)?)\s+(?:a |ad |di |per |in |su )?([a-zà-ÿ'’]{3,}(?:\s(?:di|del|della|sul|al)\s[a-zà-ÿ'’]{3,})?)/i.exec(t) || /(?:piover[àa]|nevicher[àa]|piove|nevica)\s+(?:domani |oggi )?(?:a|ad|in|su)\s+([a-zà-ÿ'’]{3,})/i.exec(t) || /\s(?:a|ad)\s+([a-zà-ÿ'’]{4,})(?:\s+(?:domani|oggi|dopodomani|stasera))?$/i.exec(t);
  if (!m) return '';
  const p = m[1].trim();
  if (NON_LUOGO.test(p.split(' ')[0])) return '';
  return p.split(' ').map(x => /^(?:di|del|della|sul|al)$/.test(x) ? x : x.charAt(0).toUpperCase() + x.slice(1)).join(' ');
}

// ── TELEVISIONE: il palinsesto serve solo a chi chiede che cosa va in onda ──
const TV_ACQ = /pollici|\d{2}\s?["”]|prezz|miglior|migliore|consigli|compra|acquist|offert|scont|scheda tecnica|oled|qled|led\b|4k|8k|smart ?tv|samsung|\blg\b|sony|hisense|philips|tcl|telecomand|antenna|canone|staffa|mobile tv|hdmi|decoder/i;
const TV_ON = w("stasera|questa sera|stanotte|oggi|domani|in onda|palinsesto|programm[a-zà-ÿ]*|prima serata|cosa (?:danno|fanno|c['’]è|trasmett[a-zà-ÿ]*)|che (?:danno|fanno)|guida tv|rai\\s?(?:\\d|uno|due|tre)");
export const tvAsk = q => !TV_ACQ.test(String(q || '')) && TV_ON.test(String(q || ''));

// ── TERREMOTI ──
export const quakeAsk = q => { const t = String(q || ''); return w('terremot[a-zà-ÿ]*|sism(?!abonus)[a-zà-ÿ]*|magnitudo|epicentro').test(t) || (w('scoss[ae]').test(t) && !/elettric|corrente|presa|spina|defibrill/i.test(t)); };

// ── CAMBIO ──
const VAL = [
  ['CAD', '(?:dollar[a-z]*\\s+canades[a-z]*|cad)'], ['AUD', '(?:dollar[a-z]*\\s+australian[a-z]*|aud)'], ['USD', '(?:dollar[a-z]*(?!\\s+(?:canades|australian|di\\s+hong|neozeland|di\\s+singapore))|usd)', '\\$'],
  ['GBP', '(?:sterlin[a-z]*|gbp)', '£'], ['CHF', '(?:fran(?:co|chi|k[a-z]*)\\s+svizzer[a-z]*|chf)'], ['JPY', '(?:yen|jpy)', '¥'], ['EUR', '(?:euro|eur)', '€'],
  ['PLN', '(?:zloty|pln)'], ['CNY', '(?:yuan|renminbi|cny)'], ['TRY', '(?:lir[ae]\\s+turc[a-z]*)'], ['RON', '(?:leu|lei\\s+rumen[a-z]*|ron)'], ['SEK', '(?:coron[ae]\\s+svedes[a-z]*|sek)'], ['NOK', '(?:coron[ae]\\s+norveges[a-z]*|nok)'], ['DKK', '(?:coron[ae]\\s+danes[a-z]*|dkk)'], ['CZK', '(?:coron[ae]\\s+cec[a-z]*|czk)'], ['HUF', '(?:fiorin[a-z]*\\s+ungheres[a-z]*|huf)'],
];
export const VAL_NOMI = { CAD: 'dollaro canadese', AUD: 'dollaro australiano', USD: 'dollaro USA', GBP: 'sterlina', CHF: 'franco svizzero', JPY: 'yen', EUR: 'euro', PLN: 'zloty', CNY: 'yuan', TRY: 'lira turca', RON: 'leu rumeno', SEK: 'corona svedese', NOK: 'corona norvegese', DKK: 'corona danese', CZK: 'corona ceca', HUF: 'fiorino ungherese' };
const IGNOTE = w('rubl[oi]|pes[oi]|rupi[ae]|dirham|dinar[oi]|real[ei]? brasilian[oi]|won|baht|shekel|dollar[oi] (?:di hong|neozeland|di singapore)[a-z ]*|coron[ae](?!\\s+(?:svedes|norveges|danes|cec|di|del))');
const METALLI = w("oro|argento|platino|palladio|gold|silver|lingott[a-z]*|sterlin[ae] d['’]oro");
export function itNumber(s) {
  let t = String(s || '').replace(/[\s'’]/g, '');
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t)) t = t.replace(/\./g, '');
  return parseFloat(t.replace(',', '.'));
}
// → {from, to, amount} oppure null
export function fxParse(q) {
  const t = String(q || '').split(' — ')[0];
  if (METALLI.test(t) || IGNOTE.test(t)) return null;
  const pos = [];
  for (const [c, re, sim] of VAL) { const r = new RegExp('(?<![' + A + '])' + re + '(?![' + A + '])' + (sim ? '|' + sim : ''), 'i'), m = r.exec(t); if (m) pos.push({ c, i: m.index, n: m[0].length }); }
  if (!pos.length || (pos.length === 1 && pos[0].c === 'EUR')) return null;
  pos.sort((a, b) => a.i - b.i);
  const NUM = '\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?';
  let from = null, amount = 1, haImporto = false;
  for (const p of pos) {
    const prima = new RegExp('(' + NUM + ')\\s*(?:di\\s+)?$').exec(t.slice(0, p.i)), dopo = /[$£€¥]/.test(t.slice(p.i, p.i + p.n)) ? new RegExp('^\\s*(' + NUM + ')').exec(t.slice(p.i + p.n)) : null;
    const m = prima || dopo; if (m) { from = p.c; amount = itNumber(m[1]); haImporto = true; break; }
  }
  if (!haImporto && !w('cambi[oa]|converti[a-zà-ÿ]*|conversione|quanto vale|quanto valgono|quotazione|exchange').test(t)) return null;
  if (pos.length === 1) return { from: pos[0].c, to: 'EUR', amount };
  const chiesta = /quant[ie]\s+([a-zà-ÿ]+(?:\s+[a-zà-ÿ]+)?)/i.exec(t);
  if (!from) { const q1 = chiesta && pos.find(p => p.i === chiesta.index + chiesta[0].indexOf(chiesta[1])); from = q1 ? pos.find(p => p !== q1).c : pos[0].c; }
  return { from, to: pos.find(p => p.c !== from).c, amount };
}

// ── ANNI FUTURI ──
// Stagioni («Serie A 2026/27») gia' iniziate e prezzi o regole dell'anno prossimo non sono «eventi che non esistono ancora».
export function futureYears(text, cy) {
  const t = String(text || '').replace(/\b(20\d\d)\s*[\/\-–]\s*(?:20)?\d\d\b/g, (m, y) => +y <= cy ? ' ' : m);
  const ys = [...t.matchAll(/\b(20\d\d|2[1-9]\d\d)\b/g)].map(m => +m[1]).filter(y => y > cy);
  if (ys.length && ys.every(y => y === cy + 1) && w('prezz[oi]|canone|bonus|tariff[ae]|cost[oi]|cost[aà]no?|quanto costa|tass[ae]|imu|isee|pension[ei]|calendari[oa]|fest[ae]|ferie|scadenz[ae]|legge|manovra|decreto|uscit[ae]|modell[oi]').test(t)) return [];
  return ys;
}
export function addMonths(d, n) { const r = new Date(d), g = d.getUTCDate(); r.setUTCMonth(r.getUTCMonth() + n); if (r.getUTCDate() !== g) r.setUTCDate(0); return r; } // 31 gennaio + 1 mese = 28 febbraio
export function nearestYear(day, mon, now = new Date()) { // giorno senza anno: il piu' vicino a oggi
  const c = now.getUTCFullYear(); return [c - 1, c, c + 1].sort((a, b) => Math.abs(Date.UTC(a, mon, day) - now) - Math.abs(Date.UTC(b, mon, day) - now))[0];
}

// ── CALCOLI: scrittura italiana → espressione per calcEval (nessun eval) ──
export function itExpr(s) {
  let e = String(s || '').trim().replace(/[=?]+\s*$/, '').replace(/^\s*(?:quanto fa|calcola|risultato di)\s*:?/i, '');
  const N = '\\d+(?:[.,]\\d+)*';
  e = e.replace(new RegExp('(' + N + ')\\s*%\\s*(?:di|of|su)\\s*(' + N + ')', 'gi'), '(($1)/100*($2))').replace(new RegExp('(' + N + ')\\s*%', 'g'), '(($1)/100)');
  e = e.replace(/(?<![\d.,])[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?(?![\d.])/g, m => m.replace(/\./g, '')).replace(/(\d),(\d)/g, '$1.$2');
  e = e.replace(/(\d|\))\s*[x×]\s*(?=[\d(.])/gi, '$1*').replace(/÷|:/g, '/').replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)').replace(/√/g, 'sqrt').replace(/radice(?: quadrata)? di\s*\(?(\d+(?:\.\d+)?)\)?/gi, 'sqrt($1)').replace(/€|euro|kg|km/gi, '');
  return e;
}

// ── CONFRONTI E SCHEDE PRODOTTO ──
const NON_PROD = /(?<![a-zà-ÿ])(?:articol[oi]|art\.|legge|leggi|decreto|comma|python|javascript|typescript|java|php|http[s2]?|html|css|sql|react|vue|angular|windows|linux|macos|versione|gdpr|iso|iva|tachipirina|paracetamolo|ibuprofene|aspirina|moment|farmac\w*|mg|ml|vaccin\w*|sintom\w*|guerra|secolo|capitolo|teorem\w*|numer[oi]|equazion\w*|verb[oi]|partita|formazion[ei]|squadr\w*|punture?|allergi\w*|nid[oi]|vino|dieta)(?![a-zà-ÿ])/i;
const FORTE = /\b(?:confront\w*|compar\w*|vs\.?)\b/i;
export function shopCompare(text, brandRe) {
  const t = String(text || '');
  if (NON_PROD.test(t)) return false;
  if (brandRe.test(t) || /\b(smartphone|telefon\w*|cellular\w*|tablet|smartwatch|laptop|notebook|portatil\w*|cuffie|tv|televisor\w*|aspirapolvere|lavatric\w*|lavastovigli\w*|frigorifer\w*|condizionator\w*|monitor|fotocamer\w*|auto|stampant\w*|console|friggitric\w*|scooter|moto|bici\w*)\b/i.test(t)) return true;
  return FORTE.test(t) && /[A-Za-z]+\s?-?\d|\d+\s?[A-Za-z]/.test(t); // sigle («confronta HD9216 e HD9252»), non numeri qualsiasi
}
export const notProduct = t => NON_PROD.test(String(t || '')) || /(?<![a-zà-ÿ])(?:converti|gauss|puntura|nido|come|cosa)(?![a-zà-ÿ])/i.test(String(t || ''));

// ── RICHIESTE ESPLICITE DI DATI VIVI: valgono anche dentro un messaggio personale («Grazie! E che tempo fa domani?») ──
const LIVE = w("notizie|news|meteo|che tempo|previsioni|classifica|risultat[oi]|partita|partite|borsa|bitcoin|prezz[oi]|quanto cost(?:a|ano)|cerca|cercami|cercare|ricerca|trovami|mi trovi|trova|puoi trovare|consigliami (?:un|una|dei|delle|qualche)|mi consigli (?:un|una|dei|delle|qualche)|elezioni|orari[o]?|programmazione|cinema|film al cinema|farmacia(?: di turno)?|ristorant[ei]|pizzeri[ae]|hotel|albergo|tren[oi]|vol[oi]|sciopero|event[oi]|concert[oi]|mostr[ae]|ha vinto|hanno vinto|chi (?:ha|sta) vin[a-z]+|tass[oi]|mutu[oi]|istat|cambio|dentista vicino|psicolog[oa] (?:a|vicino)|situazione in|cosa (?:succede|sta succedendo) (?:in|a)");
export const liveAsk = t => LIVE.test(String(t || '').replace(/[’‘]/g, "'"));
