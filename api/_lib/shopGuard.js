// 2026-12-30 — Prezzi scritti dal codice (Google Shopping via Serper), non dal modello; tabelle di confronto senza righe tutte «n.d.».
export const priceNum = v => { const m = String(v || '').replace(/[\s\u00a0\u202f]/g, '').match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/); return m ? parseFloat(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : '')) : NaN; };
export const euro = n => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
const USATO_RE = /ricondizionat|refurb|usato|\bused\b|seminuov|pre-?owned|reconditionn|rigenerat|grado [abc]\b|come nuovo/i;
const BAZAR_RE = /subito|wallapop|ebay|vinted|facebook|kijiji|back ?market|certideal|rebuy|refurbed|trendevice|swappie|cex\b|mresell|amazon (?:warehouse|renewed|seconda mano)|aliexpress|temu|wish\b|shoebuya|buylcr/i;
const ACC_RE = /\b(?:cover|custodi[ae]|pellicola|vetro temperato|ricambi?o?|singol[oa]|auricolare (?:destro|sinistro)|modellin\w*|modellismo|die[- ]?cast|scala 1[:\/]\d+|giocattol\w*|cinturino|caricabatterie|caricatore|adattatore|staffa|spazzol\w*|sacchett\w*|telecomando|adesiv\w*|guscio|tappetino|cas(?:e|es)|cavo|cavi|cable|supporto|support[oi]|protezion[ei]|screen protector|protector|skin|dock|batteri[ae]|power ?bank|puntali|cuscinetti|ear ?tips?)\b/gi;
const BUNDLE_RE = /\bbundle\b|\s\+\s|\bcon (?:gioco|giochi)\b|\bea (?:sports )?fc\b|\bfortnite\b|\bnba\b|\bcall of duty\b|\bmario kart\b|\b2 (?:dualsense|controller)\b/i;
const KNOWN_RE = /\b(?:amazon|media ?world|unieuro|euronics|trony|expert|eprice|comet|monclick|apple|samsung|mi\.com|xiaomi|sony|garmin|dyson|irobot|roborock|carrefour|decathlon|zalando|leroy merlin|ikea|bpm[- ]?power|yeppon|gamestop|esselunga|conad|coop|qvc|feltrinelli|ibs|nintendo|microsoft|lg\b|hp\b|dell|lenovo|asus|acer)/i;
const VARIANTS = ['pro max', 'pro', 'plus', 'ultra', 'mini', 'lite', 'fe', 'e'];
const vre = v => v === 'e' ? /\d\s?e\b(?!-)/ : new RegExp('\\b' + v + '\\b');
export const VEHICLE_RE = /\b(?:vespa|scooter|moto(?!rola)\w*|honda (?:sh|cb|x-?adv|forza)|yamaha|kawasaki|ducati|ktm|piaggio|benelli|triumph|fiat|panda|citro[eë]n|renault|peugeot|volkswagen|vw|golf|audi|bmw|mercedes|dacia|jeep|tesla model|byd|hyundai|skoda|toyota|auto\b)/i;

export function pickOffers(list, query, isForeign) {
  const q = String(query || '').toLowerCase();
  if (VEHICLE_RE.test(q)) return []; // Google Shopping per i veicoli trova ricambi e modellini
  const toks = q.replace(/[^a-z0-9àèéìòù ]/g, ' ').split(/\s+/).filter(t => t.length > 1 || /\d/.test(t));
  let a = (list || []).map(x => ({ title: String(x.title || ''), shop: String(x.source || '').trim(), n: priceNum(x.price), link: x.link || '' })).filter(x => {
    const t = x.title.toLowerCase(), where = x.shop + ' ' + x.link;
    if (!isFinite(x.n) || x.n <= 0 || !x.shop) return false;
    if (toks.filter(k => t.includes(k)).length < Math.ceil(toks.length * 0.7)) return false;
    if (!toks.filter(k => /\d/.test(k)).every(k => t.replace(/[^a-z0-9]/g, '').includes(k))) return false; // le sigle con numeri devono esserci tutte
    if (USATO_RE.test(x.title) || USATO_RE.test(x.shop) || BAZAR_RE.test(where) || (isForeign && isForeign(where))) return false;
    if ((t.match(ACC_RE) || []).some(w => !q.includes(w.replace(/[oiae]$/, '')))) return false;
    return !VARIANTS.some(v => vre(v).test(t) !== vre(v).test(q)); // «S25» per «S25 FE» e viceversa: prodotti diversi
  });
  // un pacchetto (console + gioco) si scarta solo se costa piu' del prodotto da solo: se costa meno e' un'offerta vera (PS5 Slim, 30/12/2026)
  a.forEach(x => { x.bundle = BUNDLE_RE.test(x.title) && !BUNDLE_RE.test(q); });
  const plainMin = Math.min(...a.filter(x => !x.bundle).map(x => x.n));
  if (isFinite(plainMin)) a = a.filter(x => !x.bundle || x.n < plainMin);
  // 2026-12-30 (prova dal vivo: PS5 Slim «da 993 EUR» con offerte a 499): la mediana buttava i prezzi giusti se la maggioranza era cara.
  // Si parte dal prezzo piu' basso; si scarta solo se e' isolato (nessun'altra offerta entro +35%) e ce ne sono altre piu' alte vicine tra loro.
  a.sort((x, y) => x.n - y.n);
  const near = i => a.filter(x => x.n >= a[i].n && x.n <= a[i].n * 1.35).length;
  while (a.length >= 3 && near(0) < 2 && !KNOWN_RE.test(a[0].shop) && a.some((x, i) => i && near(i) >= 2)) a.shift();
  // 2026-12-31: un accessorio dal titolo ambiguo in un negozio noto resta molto sotto a tutti gli altri: si scarta se costa meno del 40% della mediana e almeno due offerte sono vicine tra loro
  while (a.length >= 3 && a[0].n < a[Math.floor(a.length / 2)].n * 0.4 && a.some((x, i) => i && x.n > a[0].n * 2 && near(i) >= 2)) a.shift();
  if (a.length) a = a.filter(x => x.n <= a[0].n * 1.7);
  const seen = new Set(); a = a.filter(x => { const k = x.shop.toLowerCase(); return !seen.has(k) && seen.add(k); });
  a.forEach(x => { x.known = KNOWN_RE.test(x.shop) && !/marketplace|seller|venditore/i.test(x.shop); }); // un venditore esterno su MediaWorld o Amazon non e' il negozio
  return a.slice(0, 8);
}
// il prezzo da citare: il piu' basso in un negozio conosciuto, altrimenti il piu' basso
export const bestOffer = o => { const l = (o || [])[0]; return l ? (o.find(x => x.known && x.n <= l.n * 1.3) || l) : null; };
export const offersBlock = o => (o || []).length ? 'PREZZI DA GOOGLE SHOPPING (negozi italiani, prodotto nuovo, prezzo del momento; cita il negozio, senza link di Google):\n' + o.slice(0, 6).map(x => '- ' + x.title + ' | ' + euro(x.n) + ' | negozio: ' + x.shop + (x.known ? '' : ' (venditore non verificato)')).join('\n') : '';
const today = now => now.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' });

// «Quanto costa X?» -> nome del prodotto, solo se la domanda e' tutta li'
export function priceQuestion(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length > 90 || /https?:|\b(?:confront\w*|meglio|usat[oaie]|ricondizionat\w*|perch[eé]|vecchi\w*|storic\w*|ieri|anno scorso|al mese|noleggi\w*|ripara\w*|sostitu\w*)\b/i.test(t)) return null;
  const m = t.match(/^(?:ciao[,!]?\s+)?(?:quanto (?:costa|costano|viene|vengono)|(?:qual è|qual'è|dimmi|dammi)?\s*(?:il )?prezzo(?: attuale)?(?: (?:di|del|della|dello|degli|delle|dei)(?= )| (?=dell['’]))?)\s*(?:(?:il|lo|la|i|gli|le|un|uno|una)\s+|(?:l|un|dell)['’]\s*)?(.{3,60}?)\s*(?:oggi|adesso|ora|in italia)?\s*[?.!]*$/i);
  if (!m) return null;
  const p = m[1].trim();
  return p.length >= 3 && !VEHICLE_RE.test(p) ? p : null;
}
export function priceReply(name, offers, now) {
  const b = bestOffer(offers); if (!b || offers.length < 2) return '';
  if (!offers.some(x => x.known)) return ''; // solo venditori sconosciuti: meglio la risposta con ricerca web e fonti
  const rest = offers.filter(x => x !== b && (x.known || !b.known)).slice(0, 4), low = offers[0];
  return '**' + name + ': da ' + euro(b.n) + '** (' + b.shop + (b.bundle ? ', in un pacchetto con altri articoli' : '') + ').\n\n' + (rest.length ? '**Altre offerte trovate:**\n' + rest.map(x => '- ' + x.shop + ': ' + euro(x.n) + (x.bundle ? ' (pacchetto)' : '')).join('\n') + '\n\n' : '')
    + (low !== b ? 'C\'è anche ' + low.shop + ' a ' + euro(low.n) + ', un negozio che non riconosco: controllane l\'affidabilità prima di comprare.\n\n' : '')
    + (!b.known ? 'Sono negozi che non riconosco: controllane l\'affidabilità prima di comprare.\n\n' : '')
    + 'Prodotto nuovo, prezzi letti da Google Shopping il ' + today(now) + '. Versione, spedizione e disponibilità vanno verificate sul sito del negozio.';
}
export function pricesOnly(items, offers, now) { // riserva quando nessun modello risponde
  const have = items.filter(it => bestOffer(offers[it])); if (!have.length) return '';
  return 'In questo momento non riesco a completare il confronto delle caratteristiche. I prezzi trovati sono questi:\n\n' + items.map(it => { const b = bestOffer(offers[it]); return '- **' + it + ':** ' + (b ? euro(b.n) + ' (' + b.shop + ')' : 'non trovato'); }).join('\n') + '\n\nPrezzi letti da Google Shopping il ' + today(now) + '. Riprova tra qualche minuto per la tabella completa.';
}

const ND = /^(?:[*_\s]*(?:n\.?\s?d\.?|n\/d|n\/a|non (?:disponibil\w+|indicat\w+|specificat\w+|trovat\w+|riportat\w+|present\w+)|dato non \w+|[-–—?]+)[*_\s.]*)?$/i;
const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
// Filtro della tabella, riga per riga mentre arriva. Il prezzo viene riscritto dal codice, le righe senza alcun dato spariscono e finiscono in una frase sola.
export function tableFilter(items, offers, now, emit) {
  let buf = '', order = null, held = '', kept = 0, inTab = false; const miss = [];
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const priceCell = (it, old) => {
    const b = bestOffer(offers[it]); if (b) return euro(b.n) + ' – ' + b.shop + (b.bundle ? ' (pacchetto)' : '');
    const y = (String(old).match(/\b(20\d{2})\b/g) || []).map(Number);
    return y.length && Math.max(...y) < now.getFullYear() ? 'non trovato (ultimo dato: ' + old.replace(/[()]/g, '') + ')' : old;
  };
  const line = l => {
    if (!/^\s*\|.*\|\s*$/.test(l)) { if (inTab && !kept && held) { if (held.trim().split('\n').length < 2) emit(held); held = ''; } inTab = false; emit(l); return; }
    const c = cells(l);
    if (!inTab) { inTab = true; kept = 0; held = l;
      order = c.slice(1).map(h => items.find(it => norm(h).includes(norm(it)) || norm(it).includes(norm(h).slice(0, 40)))); 
      if (c.length !== items.length + 1 || order.some(x => !x) || new Set(order).size !== items.length) order = null;
      return; }
    if (c.every(x => /^:?-+:?$/.test(x))) { held += l; return; }
    const isPrice = /^[*_\s]*prezzo/i.test(c[0]);
    if (isPrice && order) l = '| ' + c[0] + ' | ' + order.map((it, i) => priceCell(it, c[i + 1] || 'n.d.')).join(' | ') + ' |\n';
    if (cells(l).slice(1).every(x => ND.test(x))) { miss.push(c[0].replace(/[*_]/g, '')); return; }
    if (held) { emit(held); held = ''; }
    kept++; emit(l);
  };
  return {
    push(t) { buf += t; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i + 1); buf = buf.slice(i + 1); line(l); } },
    flush() { if (buf) { const b = buf; buf = ''; line(b); } },
    cut() { buf = ''; return held; }, // ripresa di una risposta interrotta: la riga a meta' si butta (il modello la riscrive), l'intestazione in attesa resta
    reset() { buf = held = ''; inTab = false; kept = 0; miss.length = 0; },
    finish: () => miss.length ? '\n\n**Dati non trovati nelle fonti:** ' + [...new Set(miss)].join(', ').toLowerCase() + '.' : '',
  };
}
