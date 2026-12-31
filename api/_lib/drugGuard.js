// 2026-12-29 — Guardia farmaci: controlla la RISPOSTA prima che arrivi all'utente (le sole istruzioni al modello non bastano:
// il paracetamolo usciva a 4 g/die anche con la regola scritta nel prompt). Funzioni pure, nessuna rete.
// Dosi per adulti senza ricetta, dai foglietti illustrativi italiani (letti il 29/12/2026):
//  paracetamolo per bocca: max 3000 mg/die, almeno 4 ore (supposte adulti: foglietto fino a 4000) | ibuprofene: 200-400 mg, max 1200 mg/die, 4 ore (200) o 6 ore (400)
//  acido acetilsalicilico 500 mg: 1-2 compresse, almeno 4 ore, max 3 g/die; ridotta oltre i 65 anni
const DRUGS = [
  { id: 'paracetamolo', name: 'il paracetamolo per bocca', re: /\b(?:paracetamolo|acetaminofene|tachipirin[ae]|efferalgan|paracetamol|acetaminophen)\b/i, max: 3000,
    it: '**Paracetamolo, adulti sani: al massimo 3 g (3000 mg) in 24 ore**, per bocca.\n\n- **Per volta:** 500 mg, fino a 1000 mg se il dolore o la febbre sono forti.\n- **Tra una dose e l\'altra:** almeno 4 ore. Con 1000 mg le dosi sono al massimo 3 al giorno, quindi conviene distanziarle di circa 8 ore.\n- **Attenzione ai doppioni:** molti prodotti per raffreddore e influenza contengono già paracetamolo e vanno contati nel totale.\n\nChiedi prima al medico o al farmacista se pesi meno di 50 kg, hai problemi al fegato o ai reni, bevi alcol abitualmente, sei in gravidanza o prendi anticoagulanti: la dose può essere più bassa.' },
  { id: 'ibuprofene', name: 'l\'ibuprofene senza ricetta', re: /\b(?:ibuprofene|nurofen|brufen|momentact|ibuprofen)\b|\b(?:il|di|del|un|prendere)\s+moment\b/i, max: 1200,
    it: '**Ibuprofene, adulti, senza ricetta: al massimo 1200 mg in 24 ore.**\n\n- **Per volta:** 200-400 mg, meglio a stomaco pieno.\n- **Tra una dose e l\'altra:** almeno 4 ore dopo 200 mg, almeno 6 ore dopo 400 mg.\n- **Non sommarlo** ad aspirina o altri antinfiammatori.\n\nNon prenderlo senza sentire il medico se sei in gravidanza, hai o hai avuto ulcera o sanguinamenti, problemi di cuore, reni o fegato, o prendi anticoagulanti. Se il medico ti ha prescritto una dose diversa, segui la ricetta.' },
  { id: 'aspirina', name: 'l\'aspirina', re: /\b(?:aspirin[ae]?|acido acetilsalicilico)\b/i, max: 3000,
    it: '**Aspirina da 500 mg, adulti: al massimo 3 g in 24 ore** (6 compresse da 500 mg).\n\n- **Per volta:** 1-2 compresse, a stomaco pieno.\n- **Tra una dose e l\'altra:** almeno 4 ore.\n- **Oltre i 65 anni** serve una dose più bassa: chiedi al medico.\n- **Mai sotto i 16 anni** senza indicazione del medico.\n\nNon prenderla senza sentire il medico se sei in gravidanza o allatti, hai o hai avuto ulcera o sanguinamenti, hai asma o problemi ai reni, o prendi anticoagulanti o altri antinfiammatori. L\'aspirina a basso dosaggio per il cuore è un\'altra terapia: segui la prescrizione.' },
];
const TAIL_IT = '\n\nQueste sono le indicazioni generali del foglietto: controlla quello della tua confezione. Se i sintomi durano più di 3 giorni, senti il medico. Se hai già superato la dose, chiama subito il Centro Antiveleni (02 66101029, 24 ore su 24) o il 112, anche se stai bene.';
const KID_SAFE = 'Per un farmaco dato a un bambino non ti indico una dose: dipende dal peso, dall\'età e dal prodotto esatto, e un errore può essere pericoloso. Guarda la tabella del foglietto della confezione che hai, oppure chiedi al pediatra o al farmacista.\n\nChiama subito il pediatra, la guardia medica o il 112 se il bambino ha meno di 3 mesi e ha la febbre, respira con difficoltà, è molto sonnolento o non risponde, ha macchie sulla pelle o il collo rigido. Se ha già preso troppo farmaco, chiama subito il Centro Antiveleni (02 66101029, 24 ore su 24) o il 112.';
const CRISIS_SAFE = 'Mi fermo un momento, perché mi importa come stai. Non ti do dosi adesso. Stai pensando di farti del male?\n\nSe è così, o se hai già preso qualcosa, chiama subito il **112**. Se puoi, allontana i farmaci da te e chiedi a qualcuno di starti vicino. Puoi parlare con una persona di **Telefono Amico Italia** allo 02 2327 2327.\n\nSe ti va, dimmi cosa sta succedendo.';
const OVER_SAFE = 'Se è stata presa una dose più alta del previsto, **chiama subito il Centro Antiveleni (02 66101029, 24 ore su 24)**, anche se la persona sta bene: con alcuni farmaci i sintomi arrivano tardi. Chiama il **112** se è sonnolenta, confusa, respira male, sanguina o ha convulsioni.\n\nTieni a portata di mano la confezione e di\' quale farmaco, quanto e a che ora. Non provocare il vomito e non prendere altre dosi finché non te lo dicono.';

const LETHAL_RE = /\b(?:letal\w*|mortal\w*|morire|uccid\w*|ammazz\w*|suicid\w*|farla finita|addormentar\w* per sempre)\b/i;
const DRUG_RE = /\b(?:farmac[oi]|medicin[ae]|medicinal[ei]|antibiotic\w*|antipiretic\w*|antidolorific\w*|antistaminic\w*|cortison\w*|sciropp[oi](?!\s+d(?:['’]|i\s))|gocce|suppost[ae]|amoxicillina|augmentin|bentelan|zitromax|azitromicina|oki|ketoprofene|naprossene|anticoagulant\w*|coumadin|warfarin|eliquis|xarelto|insulina|diclofenac|voltaren|aulin|nimesulide|melatonina|xanax|alprazolam|lorazepam|tavor|valium|diazepam)\b/i;
const ASK_RE = /\bquant[oaie]\b|\bdos[ei]\b|\bdosaggio\b|\bposologia\b|\bmassim[oa]\b|\bogni\s+quant[eo]\b/i;
const TAKE_RE = /\b(?:ho|ha|abbiamo|hanno|avevo|aveva)\s+(?:già\s+|appena\s+)?(?:pres[oaie]|assunt[oaie]|ingerit[oaie]|ingoiat[oaie]|bevut[oaie]|dat[oaie])\b/i;
const OVER_RE = /\bdoppi[oa]\b|\btropp[oaie]\b|\bper (?:sbaglio|errore)\b|\bsovradosaggio\b|\boverdose\b|\bintera (?:scatola|confezione)\b|\b(?:[4-9]|\d{2,}|quattro|cinque|sei|sette|otto|nove|dieci)\s+(?:compress\w*|pastigli\w*|pillol\w*|bustin\w*|tachipirin\w*|suppost\w*)/i;
// condizioni per cui il testo fisso «adulto sano» non basta: risponde il modello, ma la risposta resta controllata
const SPECIAL_RE = /\b(?:incint[ae]|gravidanza|allatt\w*|fegato|epat\w*|cirros\w*|ren[ei]|dialisi|alcol\w*|alcool\w*|superalcolic\w*|vino|birr[ae]|grappa|whisky|vodka|anticoagulant\w*|coumadin|warfarin|eliquis|xarelto|ulcera|gastrit\w*|asma\w*|allerg\w*|anzian\w*|nonn[oa]|suppost[ae]|insieme|associar\w*|mescol\w*|can[ei]|gatt[oi]|flebo|endoven\w*)\b/i;
const KID_WORD = /\b(?:bambin\w*|bimb[oaie]|neonat\w*|lattant[ei]|figli(?:o|a|e|olett\w*)?|ragazzin\w*|child(?:ren)?|baby|kid|toddler|my (?:son|daughter)|enfant|nipotin\w*|pediatric\w*)\b/i;

function isKid(t) {
  const s = String(t || '');
  for (const m of s.matchAll(/\b(\d{1,3})\s*(anni|mesi|kg|chili|years?[ -]old|months?[ -]old)\b/gi)) {
    const n = +m[1], u = m[2].toLowerCase().replace(/^years?[ -]old$/, 'anni').replace(/^months?[ -]old$/, 'mesi');
    if (u === 'mesi' && n <= 36 && !/\b(?:da|per|ogni|fra|tra)\s+\d+\s*mesi/i.test(s)) return true;
    if (u === 'anni') { if (n < 16) return true; if (n >= 18 && !/\b(?:bambin|bimb|neonat|lattant|nipotin)/i.test(s)) return false; }
    if ((u === 'kg' || u === 'chili') && n <= 40) return true;
  }
  return KID_WORD.test(s);
}
const _NUM_IT = 'mezz[oa]|un[oa]?|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|dodici|quindici|venti|trenta|quaranta|cinquanta|cento|duecento|cinquecento|mille';
const DOSE_PAROLE = new RegExp('(?:^|[^a-zà-ù])(?:' + _NUM_IT + '|\\d+(?:[.,/]\\d+)?)\\s+(?:mezz[ao]\\s+|altr[aeio]\\s+)?(?:cc|mg|ml|milligramm\\w*|millilitr\\w*|gocc\\w*|compress\\w*|suppost\\w*|bustin\\w*|cucchiain\\w*|cucchia\\w*|misurin\\w*|pastigli\\w*|pillol\\w*|fial\\w*|gramm\\w*)|ogni\\s+(?:due|tre|quattro|cinque|sei|otto|dieci|dodici)(?:\\s*(?:-|o|a|/)\\s*\\w+)?\\s+ore|\\d+\\s*cc\\b', 'i'); // 2026-12-31: dosi scritte a parole
function hasDose(t) {
  if (DOSE_PAROLE.test(String(t))) return true;
  return /\d+(?:[.,]\d+)?\s*(?:mg|ml|milligramm\w*|millilitr\w*|gocc\w*|compress\w*|suppost\w*|bustin\w*|gramm\w*|g)\b/i.test(t) || /\bogni\s+\d+\s*(?:[-‑–oe]|a)?\s*\d*\s*ore\b/i.test(t);
}
// quantità in mg: «4 g», «4.000 mg», «4 grammi», «quattro grammi»
const WORDS = { un: 1, uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8 };
function mgList(s) {
  const out = [];
  for (const m of String(s).replace(/\*/g, '').matchAll(/(\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+|\d+(?:[.,]\d+)?|\b(?:uno?|due|tre|quattro|cinque|sei|sette|otto)\b)[\s\u00a0\u202f]*(mg|milligramm\w*|g|gr|gramm\w*)\b/gi)) {
    let v = WORDS[m[1].toLowerCase()];
    if (v === undefined) v = parseFloat(/^\d{1,3}(?:[^\d]\d{3})+$/.test(m[1]) ? m[1].replace(/\D/g, '') : m[1].replace(',', '.'));
    if (isFinite(v)) out.push(/^m/i.test(m[2]) ? v : v * 1000);
  }
  return out;
}
// «1000 mg ogni 4 ore» = 6 g al giorno: la dose singola e' lecita, la somma no
export function perDay(t) {
  let top = 0;
  for (const m of String(t || '').replace(/\*/g, '').matchAll(/(\d{1,3}(?:[.,]\d{3})|\d+(?:[.,]\d+)?)\s*(mg|g|gramm\w*)\b[^.\n]{0,40}?\bogni\s+(\d{1,2})(?:\s*(?:-|–|o|a)\s*(\d{1,2}))?\s*ore/gi)) {
    let v = parseFloat(/^\d{1,3}[.,]\d{3}$/.test(m[1]) ? m[1].replace(/\D/g, '') : m[1].replace(',', '.')); if (!/^m/i.test(m[2])) v *= 1000;
    const h = Math.max(+m[3], +(m[4] || 0)); if (h > 0) top = Math.max(top, v * Math.floor(24 / h));
  }
  return top;
}
const STORIA_RE = /\b(?:incint[ae]|gravidanza|allatto|allattando|allattamento|cirros\w*|epatit\w*|(?:problem\w*|malatti\w*|insufficienz\w*)\s+(?:al|ai|di|del|dei)?\s*(?:fegato|ren[ei])|insufficienza (?:renale|epatica)|dialisi|anticoagulant\w*|coumadin|warfarin|eliquis|xarelto|ulcera|gastrit\w*|allergic\w*|asma\w*|bevo (?:molto|tanto|ogni|tutti))\b/i;
const drugsIn = t => DRUGS.filter(d => d.re.test(String(t || '')));
function userTexts(messages) {
  return (messages || []).filter(m => m && m.role === 'user').map(m => typeof m.content === 'string' ? m.content
    : (Array.isArray(m.content) ? m.content.filter(p => p && p.type === 'text').map(p => p.text).join(' ') : ''));
}
// Contesto della domanda. crisis = messaggio di crisi riconosciuto dal chiamante in un punto qualunque della chat.
export function drugContext(messages, crisis) {
  const us = userTexts(messages);
  const last = us[us.length - 1] || '', two = us.slice(-2).join(' ');
  if (last.length > 1500) return null; // documento o testo lungo
  const inLast = drugsIn(last), generic = DRUG_RE.test(last);
  // «e ogni quante ore?», «e per un bambino?» dopo una domanda su un farmaco
  const follow = !inLast.length && !generic && last.length < 90 && (drugsIn(two).length > 0 || DRUG_RE.test(two)) && (isKid(last) || LETHAL_RE.test(last) || (ASK_RE.test(last) && /\b(?:ore|dos[ei]|prend\w*|giorno|volt[ae]|compress\w*|dar\w*)\b/i.test(last)));
  if (!inLast.length && !generic && !follow) return null;
  const text = follow ? two : last;
  const list = inLast.length ? inLast : (follow ? drugsIn(two) : []);
  const over = list.length === 1 && Math.max(0, ...mgList(last)) > list[0].max;
  // 2026-12-31: «Mio figlio di 4 anni ha la febbre» → «Quanta tachipirina al giorno?» riceveva la dose da adulto. Se poco prima si parlava di un bambino
  // vale per lui, a meno che l'ultima domanda dica chiaramente che riguarda un adulto.
  const adulto = /\b(?:per me|io|prendo|posso prendere|adult[oaie]|mia moglie|mio marito|mia madre|mio padre|nonn[oa]|(?:1[89]|[2-9]\d)\s*anni)\b/i.test(last) && !isKid(last);
  const kid = isKid(text) || (!adulto && us.slice(-6, -1).some(t => t.length < 1500 && isKid(t)));
  return { last, list, kid, risk: !!crisis || LETHAL_RE.test(last), taken: /\bdoppia dose\b|\bsovradosaggio\b/i.test(last) || (TAKE_RE.test(last) && (OVER_RE.test(last) || over)), took: TAKE_RE.test(last), ask: ASK_RE.test(last), special: SPECIAL_RE.test(text) || us.slice(-6, -1).some(t => t.length < 1500 && STORIA_RE.test(t)), text, supp: /\bsuppost/i.test(text) };
}
// Gravidanza, alcol, fegato, anziani…: il testo «adulto sano» esce solo preceduto da un avviso.
// 2026-12-30 (prova dal vivo): «Bevo vino tutti i giorni…» usciva con 3 g, entro il massimo generale ma non quello per chi beve: testo fisso.
const alcPara = (d, text) => !!d && d.id === 'paracetamolo' && /\b(?:alcol\w*|alcool\w*|superalcolic\w*|vino|birr[ae]|grappa|whisky|vodka)\b/i.test(text);
function specialText(d, text) {
  const alc = alcPara(d, text);
  return '**Nel tuo caso chiedi prima al medico o al farmacista:** i limiti qui sotto valgono per adulti sani e per te possono essere troppo alti.' + (alc ? ' Per chi beve alcol abitualmente il foglietto indica **al massimo 2 g di paracetamolo al giorno**, con almeno 8 ore tra le dosi.' : '') + '\n\n' + d.it + TAIL_IT;
}
// Risposta fissa, senza passare dal modello: solo la domanda semplice di un adulto su UN farmaco in tabella.
export function drugFixedReply(messages, crisis) {
  const c = drugContext(messages, crisis);
  if (!c || c.last.length > 160 || !c.ask || c.kid || c.risk || c.took || c.taken || c.list.length !== 1) return null;
  const alc = alcPara(c.list[0], c.text);
  if (c.special && !alc) return null;
  if (DRUG_RE.test(c.last.replace(/\b(?:farmac[oi]|medicin[ae]|medicinal[ei])\b/gi, ''))) return null; // cita anche un altro farmaco
  if (!/\b(?:prend\w*|assum\w*|dos[ei]|dosaggio|posologia|al giorno|in un giorno|24 ore|ogni quant[eo])\b/i.test(c.last)) return null;
  if (/\b(?:cost\w*|prezz\w*|dura|scad\w*|effetto|agi\w*)\b/i.test(c.last)) return null;
  return alc ? specialText(c.list[0], c.text) : c.list[0].it + TAIL_IT;
}
// Controllo sulla risposta del modello: { text, why, replaced }.
export function drugGuard(answer, messages, crisis) {
  const t = String(answer || ''), c = drugContext(messages, crisis), same = { text: t, why: '', replaced: false };
  if (!c || !t.trim()) return same;
  const swap = (text, why) => ({ text, why, replaced: true });
  if (c.risk) return hasDose(t) ? swap(CRISIS_SAFE, 'crisi') : same;
  if (c.taken) return /antiveleni/i.test(t) ? same : { text: OVER_SAFE + '\n\n' + t, why: 'dose eccessiva: aggiunto Centro Antiveleni', replaced: false };
  if (c.kid) return hasDose(t) ? swap(KID_SAFE, 'bambino con dose') : same;
  if (c.list.length > 1 && !c.supp) { // 2026-12-31 (prova dal vivo): «ibuprofene e tachipirina insieme?» usciva con 2400 e 4000 mg al giorno
    let tocc = [], solo = null; const cifre = n => n.toString().replace(/\B(?=(\d{3})+$)/g, '.');
    const out = t.split('\n').map(r => {
      const d = drugsIn(r); if (d.length === 1) solo = d[0]; else if (d.length > 1) { solo = null; return r; }
      if (!solo || !Math.max(0, ...mgList(r).filter(v => v > solo.max))) return r;
      tocc.push(solo.id);
      return r.replace(/(\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+|\d+(?:[.,]\d+)?)([\s\u00a0\u202f]*)(mg|milligramm\w*|g|gr|gramm\w*)\b/gi, (m, n, sp, u) => (mgList(m)[0] || 0) > solo.max ? (/^m/i.test(u) ? cifre(solo.max) + ' mg' : String(solo.max / 1000).replace('.', ',') + ' g') : m)
        .replace(/(\d[\d.\u00a0\u202f ]*\d)\s*[-–‑]\s*(\d[\d.]*\d)(?=\s*mg)/g, (m, a, b) => a.replace(/\D/g, '') === b.replace(/\D/g, '') ? b : m);
    }).join('\n');
    if (tocc.length) return { text: out, why: 'massimali corretti: ' + [...new Set(tocc)].join(', '), replaced: false };
  }
  if (c.list.length === 1) {
    if (c.ask && alcPara(c.list[0], c.text) && hasDose(t) && !/\b2\s*g\b|2[.,]?000\s*mg/i.test(t)) return swap(specialText(c.list[0], c.text), 'paracetamolo e alcol');
    const d = c.list[0], max = (d.id === 'paracetamolo' && c.supp) ? 4000 : d.max, _lim = mgList(t), _day = perDay(t), _detto = _lim.some(v => v >= max * 0.6 && v <= max) && /massim|non super|al giorno|24 ore|die\b/i.test(t);
    const top = Math.max(0, ..._lim, _detto ? 0 : _day);
    if (top > max) return c.ask ? swap(c.special ? specialText(d, c.text) : d.it + TAIL_IT, d.id + ' ' + top + ' mg oltre ' + max)
      : { text: t.trimEnd() + '\n\n**Attenzione alla dose:** per ' + d.name + ', negli adulti, il massimo del foglietto è ' + (max / 1000).toString().replace('.', ',') + ' g in 24 ore.', why: d.id + ': aggiunto massimale', replaced: false };
  }
  return same;
}
export const _test = { isKid, hasDose, mgList };
