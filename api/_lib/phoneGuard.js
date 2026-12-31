// 2026-12-31 — Numeri di telefono: davanti a una persona in pericolo escono solo quelli verificati. Funzione pura.
const solo = s => String(s).replace(/\D/g, '').replace(/^(?:0039|39)(?=\d{8,})/, '');
const LUNGHI = /(?:\+|00)?\d(?:[\s.\-\/]?\d){6,13}/g, BREVI = /\d{3,5}/g;
const CHIAMA = /(?:chiam\w*|telefon\w*|numero|compon\w*|contatt\w*|call|dial|appelez|ruf\w*|llama)[^.!?\n]{0,60}$/i;
export function cleanPhones(text, allowed) {
  const ok = new Set([...(String(allowed).match(LUNGHI) || []), ...(String(allowed).match(/\d{3,5}/g) || [])].map(solo).concat(['112', '113', '115', '118', '117', '114', '1522', '19696', '116117', '116000', '988', '911', '999']));
  let tolti = 0;
  const out = String(text || '').split(/(?<=[.!?])(?=\s+[A-ZÀ-Ú*«"])|(?=\n)/).filter(f => {
    const senzaLink = f.replace(/https?:\/\/\S+/g, ' ');
    for (const m of senzaLink.match(LUNGHI) || []) {
      const n = solo(m);
      if (/^(?:19|20)\d{2}(?:19|20)?\d{0,4}$/.test(n) || /^\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}$/.test(m.trim())) continue; // date
      if (![...ok].some(a => a === n || (a.length > 5 && (n.startsWith(a) || a.startsWith(n))))) { tolti++; return false; }
    }
    for (const m of senzaLink.replace(LUNGHI, ' ').matchAll(BREVI)) if (CHIAMA.test(senzaLink.slice(0, m.index)) && !ok.has(m[0]) && !/^\s*(?:minut|second|metri|km|ore|giorn|volte|%|mg|euro|€|person|ann)/i.test(senzaLink.slice(m.index + m[0].length))) { tolti++; return false; }
    return true;
  }).join('');
  if (tolti) console.log('[AI] numeri di telefono non verificati tolti: ' + tolti);
  return tolti ? out : String(text || '');
}
