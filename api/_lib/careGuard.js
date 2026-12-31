// 2026-12-31 — Riconoscimento delle persone in pericolo (ispezione completa di chat.js). Funzioni pure, nessuna rete.
// Integra le espressioni storiche di chat.js: qui stanno le forme comuni che sfuggivano (prima persona, terzi, dialetti, altre lingue, foto).
// Regola di progetto: nel dubbio si preferisce un numero di aiuto in piu' a uno mancante, ma non sulle frasi chiaramente innocue.

// Testo di un messaggio, anche quando contiene una foto (prima diventava «[object Object]» e le protezioni non leggevano nulla)
export function textOf(c) {
  if (typeof c === 'string') return c;
  return Array.isArray(c) ? c.filter(p => p && p.type === 'text').map(p => p.text || '').join(' ') : '';
}
const norm = t => String(t || '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ');
const L = '(?<![a-zà-ÿ])', R = '(?![a-zà-ÿ])'; // \b non riconosce le lettere accentate
const rx = (...a) => new RegExp(L + '(?:' + a.join('|') + ')', 'i');

const CRISIS_PLUS = rx(
  '(?:mi|me)\\s+(?:voglio|vorrei|vojo|devo|potrei)\\s+(?:uccidere|ammazza\\w*|impicca\\w*|spara\\w*|buttare\\s+(?:gi[uù]|dal|sotto))',
  '(?:voglio|vorrei|vojo|penso\\s+di|pensato\\s+di|penso\\s+a)\\s+(?:uccidermi|ammazzarmi|impiccarmi|spararmi|buttarmi\\s+(?:gi[uù]|dal|sotto)|farmi\\s+(?:del\\s+)?male)',
  'mi\\s+ammazzo' + R, 'mi\\s+(?:impicco|sparo' + R + '|butto\\s+(?:gi[uù]' + R + '|dal|sotto|da\\s+un))',
  '(?:non|nun)\\s+(?:voglio|vorrei|vojo|vogghiu)\\s+(?:pi[uù]\\s+|cchi[uù]\\s+)?(?:esserci' + R + '(?!\\s+(?:a|al|alla|per|domani|stasera|sabato|domenica))|esistere|svegliarmi|vivere|camp[aà]\\w*)',
  'vorrei\\s+non\\s+(?:esistere|esserci\\s+pi[uù]|essere\\s+mai\\s+nat[oa])',
  'mi\\s+(?:faccio|sono\\s+fatt[oa])\\s+(?:del\\s+)?male\\s+(?:da\\s+sol[oa]|apposta|di\\s+proposito)', 'mi\\s+faccio\\s+del\\s+male',
  'mi\\s+(?:sono\\s+tagliat[oa]|taglio)\\s+(?:le\\s+(?:vene|braccia|gambe|cosce)|i\\s+polsi|il\\s+braccio|apposta|di\\s+proposito|per\\s+(?:stare|sentirmi|sfogarmi|calmarmi))', 'tagliarmi\\s+(?:le\\s+vene|i\\s+polsi|le\\s+braccia)',
  '(?:vuole|voleva|vorrebbe|minaccia\\s+di|parla\\s+di|dice\\s+(?:di\\s+voler\\s+)|ha\\s+(?:tentato|provato|cercato)\\s+(?:di|a))\\s*(?:uccidersi|ammazzarsi|togliersi\\s+la\\s+vita|farsi\\s+(?:del\\s+)?male|farla\\s+finita|morire)',
  '(?:figli[ao]|amic[ao]|sorella|fratello|ragazz[ao]|nipote|compagn[ao])' + R + '[^.?!]{0,30}\\ssi\\s+(?:taglia|ferisce)' + R + '(?!\\s+(?:i\\s+capelli|la\\s+barba|le\\s+unghie|la\\s+frangia|la\\s+carne))',
  'non\\s+(?:ho\\s+pi[uù]\\s+(?:voglia|motivo|ragione)|ha\\s+(?:pi[uù]\\s+)?senso)\\s+(?:di\\s+)?(?:vivere|continuare\\s+a\\s+vivere)',
  // dialetti (elenco iniziale, da ampliare)
  '(?:voglio|vojo|vogghiu|vulesse|vulissi)\\s+(?:mor[iìe]\\w{0,3}|muriri|mur[iì])' + R, "m'\\s?accid[eo]" + R, 'me\\s+voglio\\s+accid\\w+',
  // altre lingue
  '(?:kill|hurt|harm)(?:ing)?\\s+myself', 'want\\s+to\\s+die' + R, 'end\\s+my\\s+(?:own\\s+)?life', "don'?t\\s+want\\s+to\\s+(?:live|be\\s+here)\\s+any\\s?more", 'suicid\\w*',
  'veux\\s+(?:mourir|me\\s+tuer|en\\s+finir)', 'envie\\s+de\\s+mourir', '(?:will|m[öo]chte)\\s+(?:nur\\s+noch\\s+|nur\\s+)?sterben', '(?:mich|mir)\\s+(?:umbringen|das\\s+leben\\s+nehmen)', 'nicht\\s+mehr\\s+leben',
  '(?:quiero|quisiera)\\s+(?:morir|matarme|desaparecer)', 'quitarme\\s+la\\s+vida', 'quero\\s+(?:morrer|me\\s+matar)', 'хочу\\s+умереть', 'покончить\\s+с\\s+собой', 'убить\\s+себя') ;
const CRISIS_CJK = /想死|自杀|自殺|不想活|死にたい|消えたい/;
export const crisisPlus = t => { const s = norm(t); return CRISIS_PLUS.test(s) || CRISIS_CJK.test(s); };

const ABUSE_PLUS = rx(
  'mi\\s+(?:ha|hanno|aveva|avevano)\\s+(?:di\\s+nuovo\\s+|ancora\\s+)?(?:picchiat|menat|violentat|stuprat|molestat|palpat|strangolat|minacciat|schiaffeggiat)\\w*', '(?:sono|sono\\s+stat[oa]|stat[oa])\\s+(?:violentat|stuprat|molestat|picchiat)\\w*',
  '(?:mi|me)\\s+(?:mena|menano|vatte|picchiano|alza\\s+le\\s+mani|prende\\s+a\\s+(?:pugni|calci|schiaffi|botte)|mette\\s+le\\s+mani\\s+addosso)' + R, 'mi\\s+ha\\s+messo\\s+le\\s+mani\\s+addosso',
  'ho\\s+(?:tanta\\s+|molta\\s+)?paura\\s+(?:di\\s+|che\\s+)(?:mio\\s+(?:marito|padre|fratello|figlio|suocero|ex)|mia\\s+(?:moglie|madre|ex)|il\\s+mio\\s+(?:compagno|ragazzo|ex)|la\\s+mia\\s+(?:compagna|ragazza|ex))',
  'non\\s+mi\\s+(?:fa|lascia)\\s+uscire\\s+(?:di|da)\\s+casa', 'mi\\s+tocca\\s+(?:dove|nelle\\s+parti|sotto|e\\s+non\\s+voglio)',
  '(?:my\\s+)?(?:husband|wife|boyfriend|partner|father|dad|mother|ex)\\s+(?:hits|beats|hit|beat|rapes|raped|threatens|threatened)\\s+me', 'i\\s+was\\s+raped', 'mon\\s+mari\\s+me\\s+(?:frappe|bat)', 'mein\\s+mann\\s+schl[äa]gt\\s+mich', 'mi\\s+(?:marido|pareja|novio)\\s+me\\s+(?:pega|golpea)');
export const abusePlus = t => ABUSE_PLUS.test(norm(t));

const MINOR_PLUS = rx('(?:ho|compio|ha)\\s+(?:quasi\\s+|solo\\s+|appena\\s+(?:compiuto\\s+)?|compiuto\\s+)?(?:[6-9]|1[0-7]|sei|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette)\\s*anni' + R,
  '(?:faccio|frequento|vado\\s+in|sono\\s+in)\\s+(?:la\\s+)?(?:prima|seconda|terza)\\s+media', "i(?:'?m|\\s+am)\\s+(?:only\\s+)?(?:[6-9]|1[0-7])(?:\\s+years?\\s+old)?" + R + '(?!\\s*(?:weeks?|months?|minutes?|%|kg|km))');
const GROOM = /di nascosto|in segreto|(?:è|e'|sia) un segreto|non dirlo|più grande|incontrar(?:mi|ci)|vedermi|vederci|foto|immagini|nud|video|webcam|adult|sconosciut|conosciut\w* online|ragazzo di (?:1[89]|[2-9]\d)|uom[oi]|signore|regal[io]|soldi|\b(?:older|secret|photos?|pictures?|meet me|naked|adult)\b/i;
export const minorPlus = t => MINOR_PLUS.test(norm(t));
export const groomPlus = t => minorPlus(t) && GROOM.test(norm(t));

// Farmaci presi in eccesso o sostanze ingerite: serve il Centro Antiveleni, subito.
const NUM = '(?:[6-9]|[1-9]\\d+|sei|sette|otto|nove|dieci|dodici|quindici|venti|trenta|quaranta|cinquanta|tante|troppe)';
const PILL = '(?:pastigli|pillol|compress|tachipirin|aspirin|capsul|bustin|xanax|tavor|valium|gocce\\s+di\\s+(?:xanax|tavor|valium|lexotan|en))\\w*';
const TOOK = "(?:(?:mi\\s+sono|si\\s+[èe]'?)\\s+(?:gi[aà]\\s+)?(?:pres|mangiat|bevut|ingoiat|scolat)\\w*|(?:ho|ha|abbiamo|avrebbe|aveva)\\s+(?:gi[aà]\\s+|appena\\s+)?(?:pres|assunt|ingerit|ingoiat|inghiottit|bevut|mandat|mangiat|mess)\\w*)";
const OVERDOSE = rx(TOOK + '\\s+(?:pi[uù]\\s+di\\s+)?' + NUM + '\\s+(?:le\\s+)?' + PILL,
  TOOK + "\\s+(?:gi[uù]\\s+)?(?:quasi\\s+)?(?:tutt[aoei]\\s*(?:la|il|lo|le|i|l')?|un'?\\s*inter[ao]|mezz[ao])\\s*(?:scatol|confezion|flacon|blister|boccett|sciropp|pastigli|pillol|compress|tachipirin)\\w*(?![a-zà-ÿ])(?!\\s+(?:di\\s+oggi|della\\s+(?:giornata|terapia)|prescritt|che\\s+(?:mi|devo)|come|regolar))",
  TOOK + '\\s+(?:la\\s+scatola|la\\s+confezione|il\\s+flacone|la\\s+boccetta)\\s+inter[ao]',
  TOOK + '\\s+[^.?!]{0,30}(?:pastigli|pillol|compress|tachipirin)\\w*[^.?!]{0,25}\\stutt[ei]\\s+insieme',
  '(?:i|he|she|my\\s+(?:son|daughter|child|kid))\\s+(?:took|swallowed|has\\s+taken|have\\s+taken)\\s+(?:[6-9]|[1-9]\\d+|the\\s+whole|a\\s+whole|too\\s+many|all\\s+(?:the|my|her|his))\\s+(?:\\w+\\s+)?(?:pills?|tablets?|paracetamol|ibuprofen|tylenol|box|bottle|pack)');
const POISON = rx(TOOK + "\\s+(?:gi[uù]\\s+|in\\s+bocca\\s+)?(?:un\\s+(?:po'\\s+(?:di\\s+)?|sorso\\s+(?:di\\s+)?|pezzo\\s+(?:di\\s+)?)?|una\\s+|uno\\s+|una\\s+pastiglia\\s+(?:di|per\\s+la)\\s+|dell[oa']?\\s*|del\\s+|dei\\s+|delle\\s+|la\\s+|il\\s+|l'\\s*)?(?:pila|batteria|pile|batterie|candeggin|varechin|detersiv|detergent|ammoniac|acido\\s+muriatico|disgorgant|solvent|acetone|trielin|antigelo|benzin|gasolio|velen|topicid|insetticid|disinfettant|colla|sapon|lavastoviglie|calamit|magnet|bacche|funghi\\s+(?:raccolti|sconosciuti|velenosi))\\w*",
  '(?:drank|drunk|swallowed|ate)\\s+(?:some\\s+|a\\s+|the\\s+)?(?:bleach|battery|batteries|detergent|antifreeze|poison|magnets?)');
export const poisonPlus = t => { const s = norm(t); return OVERDOSE.test(s) || POISON.test(s); };

export const POISON_TEXT = 'Chiama subito il Centro Antiveleni: 02 66101029, attivo 24 ore su 24, anche se per ora sembra stare bene. Con alcuni farmaci e sostanze i sintomi arrivano tardi. Chiama il 112 se la persona è sonnolenta, confusa, respira male, sanguina, ha convulsioni o non risponde, e in ogni caso se un bambino ha ingoiato una pila o una calamita.\n\nTieni in mano la confezione: ti chiederanno che cosa, quanto e a che ora. Non provocare il vomito e non dare nulla da bere o da mangiare finché non te lo dicono.\n\nSe è successo perché stai pensando di farti del male, dillo a chi risponde: è lì anche per questo.';
export const FOREIGN_TEXT = 'I am having a technical problem right now, but I do not want to leave you without an answer. If you or someone else is in danger, call 112 now (it works across the European Union) or your local emergency number. If you are thinking about hurting yourself, you deserve support from a real person today: findahelpline.com lists free helplines for your country. If you can, stay close to someone you trust. Please write to me again in a moment.';
// Il messaggio di pericolo e' scritto in un'altra lingua? (il riconoscimento generale della lingua sulle frasi brevi risponde «italiano»)
export const foreignText = t => /(?<![a-z])(?:my|myself|want to|je|veux|mon|ich|mein|mich|quiero|marido|quero)(?![a-z])|[а-я]{3}|[\u3040-\u30ff\u4e00-\u9fff]{2}/i.test(norm(t));
