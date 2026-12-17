// api/cron-supabase.js — AGGIUNTO 2026-12-17
// Tiene sveglio il progetto Supabase «ainstain» (social brAIn, piano Free): Supabase mette in pausa
// i progetti senza attività per 7 giorni. Una richiesta al giorno basta. Chiamato da Vercel Cron.
// Variabili su Vercel: SUPABASE_URL (es. https://vtcebidioffqaiopxxpu.supabase.co) e
// SUPABASE_ANON_KEY (la chiave "anon" pubblica, quella già usata da brain.html).
export const config = { runtime: 'edge', maxDuration: 30 };

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export default async function handler(req) {
  const env = process.env;
  const auth = req.headers.get('authorization') || '';
  if (env.CRON_SECRET && auth !== 'Bearer ' + env.CRON_SECRET) return json({ error: 'Non autorizzato' }, 401);
  const base = (env.SUPABASE_URL || 'https://vtcebidioffqaiopxxpu.supabase.co').replace(/\/$/, '');
  const key = env.SUPABASE_ANON_KEY;
  if (!key) return json({ ok: false, error: 'SUPABASE_ANON_KEY mancante su Vercel' }, 500);
  try {
    const r = await fetch(base + '/rest/v1/', { headers: { apikey: key, Authorization: 'Bearer ' + key } });
    return json({ ok: r.ok, status: r.status, at: new Date().toISOString() }, r.ok ? 200 : 502);
  } catch (e) { return json({ ok: false, error: String(e.message || e).slice(0, 120) }, 502); }
}
