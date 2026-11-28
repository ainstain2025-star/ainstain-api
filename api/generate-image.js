// FIX 2026-09-20: cambiato da Edge Function a funzione Node.js standard.
// La chiamata a Hugging Face falliva con un generico "internal error" DI RETE
// (fetch() falliva prima di ricevere qualunque risposta HTTP, senza dettagli
// utili) — un limite noto del motore di rete delle Vercel Edge Functions su
// certe destinazioni esterne. Le funzioni Node.js usano uno stack di rete
// più maturo (undici) e non hanno bisogno del runtime edge qui: questo
// endpoint non fa streaming (a differenza di chat.js, che resta su Edge).
//
// NOTA IMPORTANTE: le funzioni Node.js "classiche" di Vercel usano la firma
// (req, res) in stile Node/Express — NON gli oggetti Request/Response del
// Web (quelli sono specifici del runtime Edge). Da qui il riscritto completo
// invece di un semplice cambio di config.
export const config = { maxDuration: 60 };

import { generateImageWithFallback, classifyImageError } from './lib/imageGen.js';

// 2026-11-28: limite giornaliero per IP sul motore Cloudflare (serbatoio condiviso da tutti: 10.000 neuron/giorno).
// Si cambia con la variabile Vercel IMAGE_CF_DAILY_LIMIT. Se Redis non è configurato o dà errore NON blocca.
const CF_DAILY_LIMIT = Number(process.env.IMAGE_CF_DAILY_LIMIT || 12);
async function cfUnderLimit(ip) {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return true;
  try {
    const { Ratelimit } = await import('@upstash/ratelimit');
    const { Redis } = await import('@upstash/redis');
    const rl = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(CF_DAILY_LIMIT, '1 d'), prefix: 'ainstain:gen-image-cf' });
    return (await rl.limit(ip)).success;
  } catch (e) { return true; }
}

// ════════════════════════════════════════════════════════════════════════
// api/generate-image.js — Endpoint dedicato alla generazione immagine
// ════════════════════════════════════════════════════════════════════════
// Creato 2026-09-19 per la modalità diretta (non-Agente): prima il frontend
// costruiva l'URL Pollinations da solo e lo caricava alla cieca con
// <img src>, senza nessuna verifica o riserva lato server. Ora passa da qui,
// che verifica davvero la generazione e prova un secondo provider gratuito
// (Hugging Face) se Pollinations non risponde — stesso meccanismo già usato
// in api/chat.js per la modalità Agente.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') { res.status(405).send('Method not allowed'); return; }

  // Vercel (Node.js runtime) fa già il parsing automatico del body JSON in
  // req.body quando Content-Type è application/json — a differenza di Edge,
  // dove serve chiamare req.json() manualmente.
  const body = req.body || {};
  const prompt = String(body.prompt || '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'prompt mancante' });
    return;
  }
  const width  = Number.isFinite(body.width)  ? body.width  : 1024;
  const height = Number.isFinite(body.height) ? body.height : 1024;
  const seed   = Number.isFinite(body.seed)   ? body.seed   : undefined;

  // engine: 'cf' | 'pollinations' | 'hf' = solo quel motore (modalità affiancate); assente = catena automatica come prima
  const engine = ['cf', 'pollinations', 'hf'].includes(body.engine) ? body.engine : undefined;
  const hfKey = process.env.HUGGINGFACE_API_KEY; // opzionale — vedi lib/imageGen.js
  // LOG DIAGNOSTICO 2026-09-20: mai loggare la chiave stessa, solo se è presente.
  console.log('[generate-image] runtime: nodejs | hfKey presente:', !!hfKey, '| prompt:', prompt.slice(0, 60));

  if (engine === 'cf') {
    const fwd = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
    const ip = String(fwd || 'unknown').split(',')[0].trim();
    if (!(await cfUnderLimit(ip))) {
      res.status(429).json({ error: 'Hai usato le ' + CF_DAILY_LIMIT + ' immagini giornaliere del motore Cloudflare. Si riazzera domani; intanto resta il motore Pollinations.', code: 'userlimit', engine });
      return;
    }
  }

  try {
    const cf = { token: process.env.CLOUDFLARE_API_TOKEN, account: process.env.CLOUDFLARE_ACCOUNT_ID };
    const result = await generateImageWithFallback(prompt, { width, height, seed, hfKey, cf, only: engine });
    console.log('[generate-image] successo, provider:', result.provider);
    res.status(200).json({ url: result.url, provider: result.provider });
  } catch (err) {
    console.log('[generate-image] fallito:', String(err.message || err));
    const code = classifyImageError(err.message);
    const msgs = {
      quota: engine === 'cf' ? 'La quota gratuita giornaliera di Cloudflare è esaurita (si azzera alle 01:00 ora italiana).' : 'Il motore ha raggiunto il limite di richieste: riprova tra un minuto.',
      busy: 'Il motore è sovraccarico in questo momento: riprova tra poco.',
      config: 'Questo motore non è configurato.',
    };
    res.status(502).json({
      error: msgs[code] || (engine ? 'Questo motore non è riuscito a creare l\'immagine.' : 'Generazione immagine fallita su tutti i provider disponibili.'),
      code, engine: engine || 'auto',
      detail: String(err.message || err),
    });
  }
}
