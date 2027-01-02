// 2026-12-31 — Numeri di telefono: davanti a una persona in pericolo escono solo quelli verificati. Funzione pura.
const solo = s => String(s).replace(/\D/g, '').replace(/^(?:0039|39)(?=\d{8,})/, '');
const LUNGHI = /(?:\+|00)?\d(?:[\s.\-\/]?\d){6,13}/g, BREVI = /\d{3,5}/g;
const CHIAMA = /(?:chiam\w*|telefon\w*|numero|compon\w*|contatt\w*|call|dial|appelez|ruf\w*|llama)[^.!?\n]{0,60}$/i;
// 1/1/2027 (stress test): «un anno luce = 9.460.730.472.580 km» veniva cancellato come telefono inventato.
const MIGLIAIA = /^[1-9]\d{0,2}(?:\.\d{3}){2,}$/, TEL = /telefon|\btel\b|cellular|chiam|contatt|numero verde|whatsapp|centralino|\bsms\b|inoltr|segnal|\bcall\b|\bphone\b/i;
// «384 400 000 metri»: gruppi di tre con spazi, seguiti da un'unita' di misura o da cio' che si conta.
const SPAZI = /^[1-9]\d{0,2}(?:\s\d{3}){2,}$/, UNITA = /^(?:[.,]\d+)?[\s*]*(?:k?m\b|k?m[²³]|metri|chilometri|miglia|abitanti|persone|di\s|euro|€|\$|dollari|anni|secondi|kg\b|tonnellate|volte|stelle|W\b|J\b)/i;
// severo = true (persona in pericolo): ogni numero lungo non verificato si toglie. Altrimenti solo cio' che ha l'aria di un telefono.
const sembraTel = (m, frase, severo) => {
  const t = m.trim(), n = solo(t);
  if (SPAZI.test(t) && !TEL.test(frase) && UNITA.test(frase.slice(frase.indexOf(t) + t.length))) return false;
  if (MIGLIAIA.test(t) && !/^(?:800|803|840|848|892|899)\./.test(t)) return TEL.test(frase) && /^3\d/.test(t) && n.length === 10;
  return severo || TEL.test(frase) || /^(?:\+|00)/.test(t) || (/^(?:0\d|3\d|80[03]|84[08]|89[29])/.test(n) && n.length >= 8 && n.length <= 11 && /[\s\-\/]/.test(t));
};
// Fuori dal pericolo: si toglie solo l'invito esplicito a chiamare un numero che nessuna fonte ha dato. Prezzi, articoli, tabelle ed esempi restano (Basic test 2/1/2027).
const INVITO = /(?:^|[^a-zà-ÿ])(?:chiama(?:re|te|li|lo)?|telefona(?:re|te)?|inoltra(?:re|lo|te)?|contatta(?:re|te|li|lo)?|numero verde|segnala(?:re|lo|te)?)(?![a-zà-ÿ])[^.!?\n|]{0,40}?((?:\+39[\s.]?|0039[\s.]?)?(?:0\d|3\d{2}|80[03]|84[08]|89[29])(?:[\s.\-\/]?\d){5,9})(?![\s.\-\/]?\d|[.,]\d)/i;
export function cleanInviti(text, allowed) {
  const t = String(text || ''), noti = solo(allowed);
  return t.split(/(?<=[.!?])(?=\s+[A-ZÀ-Ú*«"])|(?=\n)/).filter(f => { const m = !/^\s*\|/.test(f) && f.replace(/https?:\/\/\S+/g, ' ').match(INVITO); return !m || noti.includes(solo(m[1])); }).join('');
}
export function cleanPhones(text, allowed, severo = true) {
  const ok = new Set([...(String(allowed).match(LUNGHI) || []), ...(String(allowed).match(/\d{3,5}/g) || [])].map(solo).concat(['112', '113', '115', '118', '117', '114', '1522', '19696', '116117', '116000', '988', '911', '999']));
  let tolti = 0;
  const out = String(text || '').split(/(?<=[.!?])(?=\s+[A-ZÀ-Ú*«"])|(?=\n)/).filter(f => {
    const senzaLink = f.replace(/https?:\/\/\S+/g, ' ');
    for (const m of senzaLink.match(LUNGHI) || []) {
      const n = solo(m);
      if (/^(?:19|20)\d{2}(?:19|20)?\d{0,4}$/.test(n) || /^\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}$/.test(m.trim())) continue; // date
      if (!sembraTel(m, senzaLink, severo)) continue;
      if (![...ok].some(a => a === n || (a.length > 5 && (n.startsWith(a) || a.startsWith(n))))) { tolti++; return false; }
    }
    for (const m of senzaLink.replace(LUNGHI, ' ').matchAll(BREVI)) if (CHIAMA.test(senzaLink.slice(0, m.index)) && !ok.has(m[0]) && !/^\s*(?:minut|second|metri|km|ore|giorn|volte|%|mg|euro|€|person|ann)/i.test(senzaLink.slice(m.index + m[0].length))) { tolti++; return false; }
    return true;
  }).join('');
  if (tolti) console.log('[AI] numeri di telefono non verificati tolti: ' + tolti);
  return tolti ? out : String(text || '');
}
