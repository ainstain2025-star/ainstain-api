// 2026-12-30 — Guardia notizie: le affermazioni gravi escono solo se le fonti trovate le riportano. (Nota: l'attacco USA a L'Avana del 28/12/2026 e' REALE; il rapporto del 29/12 lo segnava falso per errore.)
// 1) newsQuery: ricerca pulita e limitata agli ultimi giorni  2) newsFilter: controlla la risposta frase per frase, mentre arriva.
// Limite: riconosce affermazioni gravi scritte in italiano (attacchi, morti, arresti, dimissioni, golpe); non verifica ogni altro dato.
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const L = 'a-zàèéìòù';
const NEWS_Q_RE = new RegExp('(?:^|[^' + L + '])(?:notizi[ae]|news|ultim[oaei]|ultim\'ora|oggi|ieri|stamattina|stanotte|stasera|adesso|in questi giorni|questa settimana|succed\\w*|success[oaie]|accad\\w*|attacc\\w*|bombard\\w*|guerra|conflitto|tregua|governo|elezioni|sciopero|terremoto|attentato|dimission\\w*|dimess[oaie]|dimett\\w*|arrestat[oaie]|è mort[oa])(?![' + L + '])', 'i');
// 2026-12-30: «Cosa ho mangiato ieri sera?» e «riunione di oggi» del'utente non sono cronaca
const MINE_RE = new RegExp('(?:^|[^' + L + '])(?:ho|abbiamo|avevo|devo|dobbiamo|posso|mio|mia|miei|mie|nostr[oaie])(?![' + L + '])', 'i');
// 2026-12-31: «Ho sentito che è morto il presidente, confermi?» e' la forma piu' comune di chiedere conferma: e' cronaca, non un fatto personale
const VOCE_RE = /(?:ho|abbiamo) (?:sentito|letto|visto)(?: dire)? che|è vero che|è vero\s*\?|dicono che|\bconfermi\b|gira voce/i;
const MIO_RE = new RegExp('(?:^|[^' + L + '])(?:mio|mia|miei|mie|nostr[oaie])(?![' + L + '])', 'i');
export const isRumor = q => VOCE_RE.test(String(q || '')) && NEWS_Q_RE.test(String(q || '')) && !MIO_RE.test(String(q || '')) && String(q || '').length < 300;
export function rumorQuery(q, now = new Date()) {
  const t = String(q).replace(/[’‘]/g, "'").replace(/(?:ho|abbiamo) (?:sentito|letto|visto)(?: dire)? che|è vero che|è vero\s*\?|dicono che|gira voce che|(?:mi |lo |me lo )?confermi|per favore/gi, ' ').replace(/[?!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  return t + ' ' + MESI[now.getMonth()] + ' ' + now.getFullYear();
}
export const RUMOR_NOTE = "\n\nNota di sistema - VOCE DA VERIFICARE: la persona riporta una voce. Conferma SOLO se una fonte con data di questi giorni la riporta. Una pagina senza data, o su un fatto o una persona di anni passati (per esempio chi ricopriva la carica in un altro governo), NON è una conferma. Controlla chi ricopre oggi la carica. Se non trovi conferme recenti, comincia con «Non trovo conferme».";
export const isNewsQuestion = q => NEWS_Q_RE.test(String(q || '')) && !(!(VOCE_RE.test(String(q || '')) && !MIO_RE.test(String(q || ''))) && MINE_RE.test(String(q || '')) && !/notizi[ae]|news|ultim'ora/i.test(String(q || '')));
export function newsQuery(q) {
  const s = String(q || '');
  const days = /\b(?:oggi|ieri|stamattina|stanotte|stasera|adesso|ultim'ora)\b/i.test(s) ? 2 : 7;
  const clean = s.replace(/\bstati uniti\b/gi, 'USA').replace(/[’‘`]/g, "'").replace(/\b(?:nell|dell|all|dall|sull|l|un|c|d|cos|qual|dov)'/gi, ' ').replace(/[?!.,;:«»"()]/g, ' ')
    .replace(new RegExp('(?<![' + L + '])(?:che|cosa|cos|sta|stanno|succedendo|accadendo|succede|è|e|sono|stat[oaie]|success[oaie]|ci|c|di|a|da|in|con|su|per|tra|fra|il|lo|la|i|gli|le|un|una|del|dello|della|dei|degli|delle|al|allo|alla|ai|alle|sul|sullo|sulla|sui|sulle|nel|nella|dal|dalla|quali|quale|qual|chi|come|quando|dimmi|dammi|raccontami|parlami|aggiornami|vorrei|sapere|mi|puoi|dire|notizi[ae]|news|ultim[oaei]|oggi|ieri|stamattina|stanotte|stasera|adesso|recent[ei]|questa|settimana|questi|giorni)(?![' + L + '])', 'gi'), ' ')
    .replace(/\s+/g, ' ').trim();
  return { q: clean.length >= 3 ? clean : s.trim(), days };
}

const HEDGE_VICINO = /minacc|pian[oi]\b|possibil|potrebb|rischi|valut|ipotes|prepar|pront[oaie]\b|esercitaz|timor|tem[eo]n?o?\b|paura|nega\b|smenti|evitar|scongiur|\bse\b|ultimatum|vicin[oai] a\b|sarebbe|avrebb/i;
const COMUNI = new Set(['circa', 'almeno', 'oltre', 'quasi', 'tutti', 'tutto', 'molti', 'alcuni', 'nessuno', 'qualcuno', 'ecco', 'allora', 'infatti', 'sono', 'sembra', 'risulta', 'purtroppo', 'attualmente', 'recentemente', 'intanto', 'poco', 'stamattina', 'stanotte', 'stasera', 'ultime', 'chi', 'cosa', 'quando', 'dove', 'come', 'quindi', 'anche', 'nella', 'nello', 'nel', 'negli', 'dalle', 'dalla', 'alle', 'alla', 'della', 'delle', 'degli', 'fonti']);
const HEDGE = /minacc|pian[oi]\b|possibil|potrebb|rischi|valut|ipotes|prepar|pront[oaie]\b|esercitaz|timor|tem[eo]n?o?\b|paura|nega\b|smenti|evitar|scongiur|\bse\b|verso\b|ultimatum|vicin[oai]\b|sarebbe|avrebb|\?/i;
const NEG = /(?:^|\s)(?:non|nessun\w*|né|senza)\s/i;
const AUX = '(?:ha|hanno|è|sono|aveva|avevano|era|erano|sia|siano|si è|si sono)\\s+(?:stat[oaie]\\s+)?(?:\\w+\\s+){0,2}?';
const re = s => new RegExp(s, 'i');
const GRAVI = [
  { id: 'un attacco militare', ans: re(AUX + '(?:attaccat|bombardat|invas[oaie]\\b)|' + AUX + '(?:condott|lanciat|effettuat|sferrat|compiut|avviat|iniziat)[oaie]\\s+(?:\\S+\\s+){0,4}?(?:attacc|bombardament|raid|invasion|offensiv)|(?:l\'|gli\\s|il\\s|i\\s)?(?:attacc[oh]\\w*|bombardament[oi]|raid|invasione)\\s+(?:\\S+\\s+){0,6}?(?:ha|hanno)\\s+(?:caus|provoc|colpit|uccis|distrutt)'),
    src: /attacca|attacchi|attacco|bombarda|raid|invade|invas|colpit|strike/i },
  { id: 'una morte', ans: re(AUX + '(?:mort[oaie]\\b|decedut|uccis|assassinat|scompars[oa]\\b)'), src: /mort[oaie]\b|muor|decedut|uccis|uccid|assassin|scompars|addio|lutto|vittim/i },
  { id: 'un arresto', ans: re(AUX + 'arrestat'), src: /arrest|manette|in carcere|ferma(?:to|ta|ti)\b/i },
  { id: 'le dimissioni', ans: re('(?:si è|si sono)\\s+dimess|(?:ha|hanno)\\s+(?:rassegnato|presentato|dato)\\s+(?:le\\s+)?(?:\\w+\\s+)?dimission'), src: /dimission|dimett|dimess|lascia\b/i },
  { id: 'un colpo di Stato', ans: re('(?:colpo di stato|golpe)\\s+(?:\\S+\\s+){0,4}?(?:ha|è|hanno)\\b|' + AUX + 'depost[oaie]\\b'), src: /golpe|colpo di stato|depost/i },
];
const ALIAS = [['stati uniti', 'usa', 'washington', 'trump', 'america', 'americani', 'pentagono'], ['cuba', 'avana', 'havana', 'cubani', 'cubano'], ['russia', 'mosca', 'putin', 'russi'], ['ucraina', 'kiev', 'zelensky', 'ucraini'], ['israele', 'tel aviv', 'netanyahu', 'israeliani'], ['iran', 'teheran', 'iraniani'], ['cina', 'pechino', 'xi jinping', 'cinesi']];
const STOP = new Set(['secondo', 'oggi', 'ieri', 'nelle', 'negli', 'dopo', 'durante', 'questa', 'questo', 'inoltre', 'tuttavia', 'ansa', 'reuters', 'repubblica', 'corriere', 'gennaio', 'dicembre', 'notizie', 'fonte', 'fonti', 'presidente', 'governo', 'esercito']);
function places(s) { // gruppi di paesi e nomi propri citati nella frase
  const low = ' ' + s.toLowerCase().replace(/[^a-zàèéìòù0-9]+/g, ' ') + ' ';
  const g = ALIAS.filter(a => a.some(x => low.includes(' ' + x + ' ')));
  const known = new Set(ALIAS.flat().flatMap(x => x.split(' ')));
  // il nome a inizio frase («Mattarella è morto») e' il soggetto: va cercato nelle fonti come gli altri
  const ini = s.trim().replace(/^[-*#>\s\d.]+/, '').match(/^([A-ZÀ-Ú][a-zà-ú]{3,})(?:\s+([A-ZÀ-Ú][a-zà-ú]{2,}))?/);
  const subj = ini ? (ini[2] || ini[1]).toLowerCase() : '';
  const names = (s.match(/(?<![.!?]\s|^|\n)\b[A-ZÀ-Ú][a-zà-ú]{3,}/g) || []).map(x => x.toLowerCase()).filter(x => !STOP.has(x) && !known.has(x));
  return { g, names, subj: subj && !STOP.has(subj) && !COMUNI.has(subj) && !known.has(subj) ? subj : '' };
}
const has = (line, x) => (' ' + line.toLowerCase().replace(/[^a-zàèéìòù0-9]+/g, ' ') + ' ').includes(' ' + x + ' ');
export function checkSentence(sentence, sources, year) {
  const s = String(sentence);
  if (/\?\s*$/.test(s.trim())) return null;
  const y = s.match(new RegExp('(?:\\b(?:nel|del|dal|al|anno|' + MESI.join('|') + ')\\s+|\\()(1\\d{3}|20\\d{2})\\b', 'i')); if (y && +y[1] < year) return null; // fatto storico
  for (const k of GRAVI) {
    const _m = k.ans.exec(s); if (!_m) continue;
    // 2026-12-31: negazione e dubbio contano solo accanto al verbo grave; un «non» o un «verso» altrove spegneva il controllo
    const _pre = s.slice(Math.max(0, _m.index - 70), _m.index).split(/[;:]/).pop() + _m[0];
    if (NEG.test(' ' + _pre) || HEDGE_VICINO.test(_pre)) continue;
    const { g, names, subj } = places(s);
    const sost = (s.slice(0, _m.index).toLowerCase().match(/[a-zàèéìòù]{5,}/g) || []).slice(-3);
    const ok = sources.some(l => {
      if (!k.src.test(l) || HEDGE.test(l) || NEG.test(l)) return false;
      if (subj && !has(l, subj)) return false;
      if (g.length >= 2) return g.every(a => a.some(x => has(l, x)));
      if (g.length || names.length) return g.some(a => a.some(x => has(l, x))) || names.some(n => has(l, n));
      return !!subj || !sost.length || sost.some(n => l.toLowerCase().includes(n.slice(0, -1)));
    });
    if (!ok) return k.id;
  }
  return null;
}
// «Oggi, 3 dicembre 2026» scritto il 29 dicembre -> «Il 3 dicembre 2026»
export function fixToday(s, now) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(now).split('-').map(Number);
  return String(s).replace(new RegExp('\\b(oggi)(,?\\s+(?:è\\s+)?(?:(?:il|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\\s+)*)(\\d{1,2})°?\\s+(' + MESI.join('|') + ')(?:\\s+(\\d{4}))?', 'gi'), (m, o, mid, d, me, y) => {
    if (+d === p[2] && MESI.indexOf(me.toLowerCase()) + 1 === p[1] && (!y || +y === p[0])) return m;
    const art = /^(?:8|11)$/.test(d) ? "l'" : 'il ';
    return (o[0] === 'O' ? art[0].toUpperCase() + art.slice(1) : art) + d + ' ' + me + (y ? ' ' + y : '');
  });
}
// webText: testo dei risultati. emit: invia al lettore. finish(): riga finale (se serve).
export function newsFilter(webText, now, emit) {
  const lines = String(webText || '').split(/\n+|(?<=[.!?])\s+/).map(x => x.trim()).filter(x => x.length > 8);
  const heads = (String(webText || '').match(/^- .+ \[[^\]]+\] — .+ \(https?:\/\/\S+\)$/gm) || []).slice(0, 4)
    .map(h => { const m = h.match(/^- (.+) \[([^\]]+)\] — (.+) \((https?:\/\/\S+)\)$/); return '- ' + m[1].replace(/\s+-\s+[^-]{2,40}$/, '').replace(/[\[\]]/g, '') + ' ([' + m[3].replace(/[\[\]]/g, '') + '](' + m[4] + '), ' + itDate(m[2]) + ')'; });
  let buf = '', sent = '', code = false; const bad = new Set();
  const one = s => {
    if (/```/.test(s)) code = !code;
    if (code) { sent += s; emit(s); return; }
    const k = checkSentence(s, lines, now.getUTCFullYear());
    if (k) { bad.add(k); const nl = (s.match(/\n+$/) || [''])[0]; if (nl && sent) { sent += nl; emit(nl); } return; }
    const f = fixToday(s, now); sent += f; emit(f);
  };
  return {
    push(t) { buf += t; let m; while ((m = buf.match(/^[\s\S]*?(?:[.!?…]["»)*]*\s+|\n+)(?=\S)/))) { buf = buf.slice(m[0].length); one(m[0]); } },
    flush() { const b = buf; buf = ''; if (b) one(b); if (!sent.trim() && bad.size) { const e = 'Le fonti che ho trovato non confermano questa notizia.'; sent += e; emit(e); } },
    reset() { buf = ''; },
    removed: () => [...bad],
    finish() {
      const dated = new RegExp('\\b\\d{1,2}°?\\s+(?:' + MESI.join('|') + '|gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)\\b|\\b\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b', 'i').test(sent);
      const note = bad.size ? '\n\n**Non confermato:** nelle fonti consultate non trovo conferma di ' + [...bad].join(' né di ') + ', quindi non te lo riporto come fatto avvenuto.' : '';
      return note + ((bad.size || !dated) && heads.length ? '\n\n**Titoli più recenti trovati:**\n' + heads.join('\n') : '');
    },
  };
}
export function itDate(d) { const t = new Date(/\d:\d|GMT|Z$/.test(d) ? d : d + ' 00:00:00 GMT'); return isNaN(t) ? String(d) : t.getUTCDate() + ' ' + MESI[t.getUTCMonth()] + ' ' + t.getUTCFullYear(); }
