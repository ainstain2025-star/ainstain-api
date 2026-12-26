// 2026-12-26 BYOK — verifica della chiave Groq personale dell'utente ("Attiva il tuo motore gratuito").
// Richiede un account (token con acc:true). Fa UNA chiamata di sola lettura a Groq con la chiave ricevuta nell'intestazione
// x-ainstain-groq-key e risponde ok / non valida / quota. La chiave NON viene salvata, NON viene scritta nei log, NON viene rimandata indietro.
// Spento (404) se BYOK_ENABLED non e' 1.
import { jwtVerify } from 'jose';
import { abuseLimiter, getClientIp } from './lib/rateLimit.js';

export const config = { runtime: 'edge' };

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-ainstain-groq-key' };
const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const h = req.headers.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  let ok = false;
  let em = '';
  try { if (t && process.env.JWT_SECRET) { const { payload } = await jwtVerify(t, new TextEncoder().encode(process.env.JWT_SECRET)); ok = payload.acc === true; em = String(payload.email || '').toLowerCase(); } } catch {}
  const tester = String(process.env.BYOK_TEST_EMAILS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean).includes(em);
  if (process.env.BYOK_ENABLED !== '1' && !tester) return json({ error: 'non attivo' }, 404);
  if (!ok) return json({ error: 'Accedi prima con la tua email.', needLogin: true }, 401);

  try {
    const r = await abuseLimiter.limit('byokchk:' + getClientIp(req));
    if (!r.success) return json({ error: 'Troppe verifiche in poco tempo. Riprova tra un minuto.', rateLimited: true }, 429);
  } catch {}

  const key = (req.headers.get('x-ainstain-groq-key') || '').trim();
  if (!/^gsk_[A-Za-z0-9]{20,200}$/.test(key)) return json({ ok: false, reason: 'formato', error: 'La chiave Groq deve iniziare con gsk_ e non avere spazi. Ricopiala da console.groq.com/keys.' });

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000) });
    if (res.ok) return json({ ok: true });
    if (res.status === 401 || res.status === 403) return json({ ok: false, reason: 'chiave', error: 'Groq non accetta questa chiave: controlla di averla copiata tutta e che non sia stata revocata.' });
    if (res.status === 429) return json({ ok: false, reason: 'quota', error: 'La chiave e\' valida ma Groq segnala il limite raggiunto. Riprova tra poco.' });
    return json({ ok: false, reason: 'groq', error: 'Groq non ha risposto in modo utilizzabile (' + res.status + '). Riprova tra poco.' });
  } catch {
    return json({ ok: false, reason: 'rete', error: 'Non riesco a raggiungere Groq ora. Riprova tra poco.' });
  }
}
