// api/mistral-test.js — prova dal vivo di Mistral con una domanda a scelta (solo per il proprietario) — 2026-12-05
// Serve per il confronto di qualità AInstAIn vs Mistral (checklist 5.165): manda UNA domanda a Mistral
// (stessa chiave MISTRAL_API_KEY già usata da chat.js) e restituisce la risposta intera.
// /api/mistral-test?key=VISITS_ADMIN_KEY&q=<domanda urlencoded>
// Costo: una chiamata a Mistral per domanda, dal piano a pagamento già attivo. Non tocca chat.js,
// non salva nulla, non mostra mai la chiave.
export const config = { runtime: 'edge' };

export default async function handler(req) {
  const u = new URL(req.url);
  const admin = process.env.VISITS_ADMIN_KEY || '';
  if (!admin || (u.searchParams.get('key') || '') !== admin) return new Response('Non autorizzato', { status: 401 });

  const q = (u.searchParams.get('q') || '').slice(0, 4000);
  if (!q) return new Response(JSON.stringify({ errore: 'manca il parametro q (la domanda)' }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return new Response(JSON.stringify({ errore: 'MISTRAL_API_KEY non presente su Vercel' }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  const model = process.env.MISTRAL_MODEL || 'mistral-small-latest';

  const t0 = Date.now();
  try {
    const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: q }], max_tokens: 1200, temperature: 0.3, stream: false }),
      signal: AbortSignal.timeout(28000),
    });
    const ms = Date.now() - t0;
    const txt = await res.text();
    let j = null; try { j = JSON.parse(txt); } catch {}
    if (!res.ok) {
      const msg = (j && ((j.error && j.error.message) || j.message)) || txt.slice(0, 300);
      return new Response(JSON.stringify({ stato: 'ERRORE ' + res.status, ms, modello: model, dettaglio: msg }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    const risp = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return new Response(JSON.stringify({ stato: risp ? 'OK' : 'VUOTA', ms, modello: (j && j.model) || model, risposta: risp || '' }, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch (e) {
    return new Response(JSON.stringify({ stato: 'ERRORE', ms: Date.now() - t0, dettaglio: String(e && e.message || e).slice(0, 300) }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}
