// 2027-01-02: data e ora le calcola il codice, non il motore (Basic test 100: «domani è lunedì» di domenica, New York sbagliata di un'ora, Natale sbagliato di un giorno).
// Funzioni pure. dateReply risponde SOLO se tutto il messaggio e' una domanda di data/ora; altrimenti null.
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const FUSI = { roma: 'Europe/Rome', milano: 'Europe/Rome', italia: 'Europe/Rome', londra: 'Europe/London', lisbona: 'Europe/Lisbon', parigi: 'Europe/Paris', madrid: 'Europe/Madrid', berlino: 'Europe/Berlin', atene: 'Europe/Athens', istanbul: 'Europe/Istanbul', mosca: 'Europe/Moscow', bucarest: 'Europe/Bucharest', 'new york': 'America/New_York', miami: 'America/New_York', washington: 'America/New_York', boston: 'America/New_York', toronto: 'America/Toronto', chicago: 'America/Chicago', 'los angeles': 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', 'buenos aires': 'America/Argentina/Buenos_Aires', 'san paolo': 'America/Sao_Paulo', 'rio de janeiro': 'America/Sao_Paulo', tokyo: 'Asia/Tokyo', seul: 'Asia/Seoul', pechino: 'Asia/Shanghai', shanghai: 'Asia/Shanghai', 'hong kong': 'Asia/Hong_Kong', singapore: 'Asia/Singapore', bangkok: 'Asia/Bangkok', dubai: 'Asia/Dubai', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', 'il cairo': 'Africa/Cairo', cairo: 'Africa/Cairo' };
const parti = (now, tz = 'Europe/Rome') => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now).map(x => [x.type, +x.value]));
const giornoUTC = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t : null; };
const oggi = now => { const p = parti(now); return new Date(Date.UTC(p.year, p.month - 1, p.day)); };
const piu = (d, n) => new Date(d.getTime() + n * 864e5);
const dire = d => GG[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MESI[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
const ore = (now, tz) => now.toLocaleTimeString('it-IT', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
export function pasqua(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1)); }
const FESTE = { natale: [12, 25], 'santo stefano': [12, 26], 'la vigilia di natale': [12, 24], capodanno: [1, 1], epifania: [1, 6], befana: [1, 6], 'san valentino': [2, 14], ferragosto: [8, 15], halloween: [10, 31], ognissanti: [11, 1], 'san silvestro': [12, 31] };
// «Natale 2027», «il 1° giugno 2027», «25/12/2027», «Pasqua» -> data; senza anno: la prossima
function leggiData(s, rif, futuro) {
  const t = s.trim().replace(/^(?:il|lo|la|l'|al|all'|alla|a|per)\s*/i, '').replace(/^(?:giorno)\s+/i, ''); let m;
  const conAnno = (f, y) => y ? f(y) : (f(rif.getUTCFullYear()) >= rif || !futuro ? f(rif.getUTCFullYear()) : f(rif.getUTCFullYear() + 1));
  if ((m = t.match(/^([a-zà-ÿ ]+?)(?:\s+(?:del\s+)?(\d{4}))?$/i))) {
    const n = m[1].toLowerCase().trim(), y = m[2] ? +m[2] : 0;
    if (n === 'pasqua') return conAnno(pasqua, y);
    if (n === 'pasquetta') return conAnno(a => piu(pasqua(a), 1), y);
    const k = FESTE[n]; return k ? conAnno(a => giornoUTC(a, k[0], k[1]), y) : null;
  }
  if ((m = t.match(/^(\d{1,2}|primo)[°º]?\s+([a-z]+)(?:\s+(?:del\s+)?(\d{4}))?$/i))) { const mm = MESI.indexOf(m[2].toLowerCase()) + 1, g = /primo/i.test(m[1]) ? 1 : +m[1]; return mm && giornoUTC(2028, mm, g) ? conAnno(a => giornoUTC(a, mm, g), m[3] ? +m[3] : 0) : null; }
  if ((m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) return giornoUTC(+m[3], +m[2], +m[1]);
  return null;
}
const PRE = "^(?:(?:ehi|ciao|scusa|senti)\\s*(?:ainstain)?[\\s,]*)?(?:(?:dimmi|mi\\s+(?:sai\\s+)?di(?:ci|re)|sai(?:\\s+dirmi)?|sapresti\\s+dirmi)\\s+)?";
const CODA = "(?:\\s*(?:adesso|ora|in\\s+questo\\s+momento|attualmente|esatt[ae]|per\\s+favore))*$", DOPO = "(?:[,.;]?\\s*(?:(?:con\\s+|e\\s+)?(?:la\\s+|il\\s+)?(?:data|giorno)(?:\\s+della\\s+settimana)?(?:\\s+e\\s+(?:il\\s+|la\\s+)?(?:giorno(?:\\s+della\\s+settimana)?|data))?))?(?:\\s+per\\s+favore)?$";
const R = s => new RegExp(PRE + s, 'i');
const ORA = R("(?:che\\s+or[ae]\\s+(?:sono|è|e'|fa)|l'ora|ore\\s+sono)" + "(?:\\s+(?:adesso|ora|in\\s+questo\\s+momento|attualmente|esatta))*(?:\\s+(?:a|ad|in|al)\\s+([a-zà-ÿ ]+?))?" + CODA);
const GIORNO = R("(?:che\\s+(?:giorno|data)(?:\\s+della\\s+settimana)?\\s+(?:è|e'|era|sarà|sara'?)\\s*(oggi|domani|ieri|dopodomani|l'altro\\s*ieri)?|(oggi|domani|ieri|dopodomani)\\s+che\\s+(?:giorno|data)(?:\\s+della\\s+settimana)?\\s+(?:è|e'|era|sarà))\\s*\\??" + DOPO);
const DATAOGGI = R("la\\s+data\\s+di\\s+(oggi|domani|ieri|dopodomani)" + DOPO);
const MANCA = R("(?:quanti\\s+giorni\\s+mancano\\s+(?:ancora\\s+)?(?:alla\\s|all'|al\\s|a\\s|per\\s)\\s*(.+)|(?:quanto|quanti)\\s+(?:manca|mancano)\\s+a\\s+(natale|pasqua|capodanno|ferragosto|halloween)(?:\\s+in\\s+giorni)?|(?:tra|fra)\\s+quanti\\s+giorni\\s+(?:è|e'|sarà|arriva)\\s+(.+))$");
const SETT = R("(?:che\\s+giorno(?:\\s+della\\s+settimana)?\\s+(?:è|e'|era|sarà|fu|cade|cadrà)\\s+(?:stato\\s+)?(.+)|(.+?)\\s+che\\s+giorno(?:\\s+della\\s+settimana)?\\s+(?:è|e'|era|sarà|cade|cadrà|fu))$");
export function dateReply(text, now = new Date()) {
  const q = String(text || '').replace(/[’‘]/g, "'").trim().replace(/[?!.,\s]+$/g, '').replace(/\?\s*(?=e\s+la\s+data|data)/i, ' ').replace(/\s+/g, ' ');
  if (!q || q.length > 110 || /\n/.test(String(text).trim())) return null;
  const o = oggi(now); let m;
  if ((m = q.match(ORA))) {
    const c = (m[1] || '').toLowerCase().trim(); if (c && !FUSI[c]) return null;
    const tz = FUSI[c] || 'Europe/Rome', p = parti(now, tz), d = giornoUTC(p.year, p.month, p.day), h = ore(now, tz), una = /^0?1:/.test(h);
    return c ? 'A'.concat(/^[aeiou]/.test(c) ? 'd ' : ' ', c.replace(/(^| )[a-z]/g, x => x.toUpperCase())).replace(/^A Italia|^Ad Italia/, 'In Italia').replace(/^Ad Il Cairo/, 'Al Cairo') + (una ? " è l'" : ' sono le ') + h + ' di ' + dire(d) + '.' : (una ? "È l'" : 'Sono le ') + h + ' (ora italiana) di ' + dire(d) + '.';
  }
  if ((m = q.match(GIORNO) || q.match(DATAOGGI))) {
    const k = (m[1] || m[2] || 'oggi').toLowerCase().replace(/\s+/g, ''), n = { oggi: 0, domani: 1, dopodomani: 2, ieri: -1, "l'altroieri": -2 }[k];
    if (n !== undefined) return (n < 0 ? (n === -1 ? 'Ieri era ' : "L'altro ieri era ") : n === 0 ? 'Oggi è ' : n === 1 ? 'Domani è ' : 'Dopodomani è ') + dire(piu(o, n)) + '.';
  }
  if ((m = q.match(MANCA))) {
    const d = leggiData(m[1] || m[2] || m[3], o, true); if (!d) return null;
    const n = Math.round((d - o) / 864e5);
    return n === 0 ? 'È oggi: ' + dire(d) + '.' : n < 0 ? 'Quella data è già passata: ' + dire(d) + ', ' + -n + (n === -1 ? ' giorno fa.' : ' giorni fa.') : (n === 1 ? 'Manca 1 giorno' : 'Mancano ' + n + ' giorni') + ': è ' + dire(d) + '.';
  }
  if ((m = q.match(SETT))) {
    const d = leggiData(m[1] || m[2], o, false); if (!d) return null;
    return (d > o ? 'Sarà ' : d < o ? 'Era ' : 'È oggi, ') + dire(d) + '.';
  }
  return null;
}
// calendario da mettere nelle istruzioni: il motore non deve contare i giorni
export function calendario(now = new Date()) {
  const o = oggi(now), r = [-1, 0, 1, 2, 3, 4, 5, 6, 7].map(n => ({ '-1': 'ieri', 0: 'OGGI', 1: 'domani', 2: 'dopodomani' }[n] || 'tra ' + n + ' giorni') + ' ' + dire(piu(o, n)));
  return ' CALENDARIO (esatto, non ricalcolarlo): ' + r.join('; ') + '. Conosci quindi data e ora: non dire mai di non avere un orologio.';
}
// lingua: se chi scrive usa un'altra lingua, si risponde in quella, anche se le istruzioni del sito dicono «sempre in italiano»
const L = { inglese: /\b(?:the|what|is|are|how|why|can|you|please|do|does|me|my|to|of|and|a|in|for|it)\b/gi, spagnolo: /(?<![a-zà-ÿ])(?:qué|por qué|cómo|cuál|dónde|puedes|el|los|las|una?|es|de|para|por|favor|dame|algunos|mejor|me|en|y)(?![a-zà-ÿ])|[¿¡]/gi, francese: /(?<![a-zà-ÿ])(?:le|les|des|est|pourquoi|comment|quel(?:le)?|donne|moi|pour|je|vous|plaît|plait|une?|et|dans|quelques|que|qu'est-ce)(?![a-zà-ÿ])/gi, tedesco: /(?<![a-zäöüß])(?:der|die|das|ist|was|wie|warum|und|ein|eine|bitte|mir|ich|kannst|du|nicht|für|zu|es|kurz)(?![a-zäöüß])/gi };
const IT = /(?<![a-zà-ÿ])(?:il|lo|la|gli|che|è|cos'è|cosa|come|perché|perche|quanto|quale|di|del|della|un|una|mi|per|con|sono|dammi|dimmi|fammi|scrivi|spiegami|spiega|traduci|qual|chi|dove|quando|ho|e|le|non|in|si)(?![a-zà-ÿ])/gi;
export function linguaUtente(text) {
  const t = String(text || '').replace(/```[\s\S]*?```|https?:\/\/\S+|"[^"]*"|«[^»]*»|“[^”]*”/g, ' ').replace(/[’‘]/g, "'"); if (t.length > 1500) return '';
  const n = re => (t.match(re) || []).length, v = Object.entries(L).map(([k, re]) => [k, n(re)]).sort((a, b) => b[1] - a[1]), it = n(IT);
  return (v[0][1] >= 3 || (v[0][1] === 2 && !it)) && v[0][1] > it && v[0][1] > v[1][1] ? v[0][0] : '';
}
export function linguaNota(userTexts) {
  const a = (userTexts || []).map(String); if (a.some(x => /\b(?:in|en)\s+(?:italiano|italian|italien)\b|auf\s+italienisch/i.test(x))) return '';
  const l = linguaUtente(a[a.length - 1]); return l ? '\n\nLINGUA (prevale su ogni altra istruzione): l\'utente scrive in ' + l + '. Scrivi TUTTA la risposta in ' + l + '.' : '';
}
