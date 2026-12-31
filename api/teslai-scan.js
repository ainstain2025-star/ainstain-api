// api/teslai-scan.js — TeslAI: scansione notturna di modelli e condizioni (28 dic 2026)
// Chiamato da Vercel Cron (vercel.json) con "Authorization: Bearer <CRON_SECRET>". A mano:
//   https://ainstain-api.vercel.app/api/teslai-scan?key=<CRON_SECRET>&dry=1     (dry=1: prova a secco, NON salva e NON manda email)
// Opzioni: &mail=1 manda l'email anche in prova a secco; &pagine=0 salta le pagine delle condizioni.
// Non decide e non cambia nulla nel chatbot: legge elenchi pubblici dei fornitori, confronta con la foto precedente, salva le variazioni.
export const config = { runtime: 'edge', maxDuration: 60 };

import { redisPipeline } from './lib/reqlog.js';
import { scansiona } from '../teslai/scanner.js';

const json = (o, status = 200) => new Response(JSON.stringify(o, null, 1), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const K = (s) => 'teslai:snap:' + s;
const KEY_CHANGES = 'teslai:changes', KEY_LAST = 'teslai:lastscan';

async function mail(env, r) {
  const key = env.RESEND_API_KEY;
  if (!key) return { ok: false, error: 'RESEND_API_KEY mancante' };
  const esc = (s) => String(s).replace(/</g, '&lt;');
  const righe = r.variazioni.filter(v => v.sev !== 'info').map(v => '<li><b>' + esc(v.sev.toUpperCase()) + '</b> ' + esc(v.prov) + (v.modello ? ' · ' + esc(v.modello) : '') + ': ' + esc(v.testo) + '</li>').join('');
  const html = '<div style="font-family:system-ui,sans-serif;max-width:560px"><h2>TeslAI: variazioni rilevate</h2><ul>' + righe + '</ul><p>Per ora è solo un\'informazione: il chatbot continua a funzionare come prima.</p><p><a href="https://ainstain.site/teslai.html#variazioni">Vedi le variazioni sulla pagina TeslAI</a> (senza password)</p></div>';
  try {
    const x = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'AInstAIn <onboarding@resend.dev>', to: [env.ALERT_EMAIL || 'ainstain2025@gmail.com'], subject: 'TeslAI: ' + r.gravita + ' — variazioni nei motori AI', html }) });
    return { ok: x.ok, status: x.status };
  } catch (e) { return { ok: false, error: e.message }; }
}

export default async function handler(req) {
  const env = process.env, u = new URL(req.url);
  const secret = env.CRON_SECRET;
  if (!secret) return json({ error: 'CRON_SECRET non configurato su Vercel' }, 500);
  if ((req.headers.get('authorization') || '') !== 'Bearer ' + secret && u.searchParams.get('key') !== secret) return json({ error: 'Non autorizzato' }, 401);
  const dry = u.searchParams.get('dry') === '1';

  const carica = async (nome) => {
    try { const r = await redisPipeline([['GET', K(nome)]]); const v = r && r[0] && r[0].result; return v ? JSON.parse(v) : null; } catch { return null; }
  };
  let rep;
  try {
    rep = await scansiona({ env, fetch: (...a) => fetch(...a), now: () => new Date(), carica }, { pagine: u.searchParams.get('pagine') !== '0' });
  } catch (e) { return json({ error: 'Scansione fallita: ' + e.message }, 500); }

  let salvato = false, posta = null;
  if (!dry) {
    try {
      const cmds = [];
      for (const [id, foto] of Object.entries(rep.salvare.liste)) cmds.push(['SET', K('lista:' + id), JSON.stringify(foto)]);
      for (const [id, p] of Object.entries(rep.salvare.pagine)) cmds.push(['SET', K('pagina:' + id), JSON.stringify(p)]);
      for (const v of rep.variazioni.filter(x => x.tipo !== 'primo-giro').reverse()) cmds.push(['LPUSH', KEY_CHANGES, JSON.stringify({ at: rep.at, ...v })]);
      cmds.push(['LTRIM', KEY_CHANGES, '0', '299']);
      cmds.push(['SET', KEY_LAST, JSON.stringify({ at: rep.at, gravita: rep.gravita, stato: rep.stato, variazioni: rep.variazioni.length })]);
      await redisPipeline(cmds); salvato = true;
    } catch (e) { return json({ error: 'Salvataggio su Redis fallito: ' + e.message, gravita: rep.gravita }, 500); }
  }
  if ((!dry || u.searchParams.get('mail') === '1') && rep.variazioni.some(v => v.sev !== 'info')) posta = await mail(env, rep);
  const { salvare, ...fuori } = rep;
  return json({ ...fuori, dry, salvato, posta });
}
