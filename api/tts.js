// api/tts.js — Voci neurali italiane gratuite (Microsoft Edge TTS) per Sofia, Elia, AInstAIn.
// 2026-11-28: creato. Funzione Node.js standard (non Edge), come edit-image.js.
// Servizio NON ufficiale: se non risponde, il sito torna da solo alle voci del browser.
// Prova di funzionamento: apri https://ainstain-api.vercel.app/api/tts?test=1
export const config = { maxDuration: 60 };

import { EdgeTTS } from 'edge-tts-universal';

const VOICES = {
  f: ['it-IT-IsabellaNeural', 'it-IT-ElsaNeural'],
  m: ['it-IT-DiegoNeural'],
  n: ['it-IT-GiuseppeMultilingualNeural', 'it-IT-BenignoNeural', 'it-IT-DiegoNeural'],
};
const TONE = { f: { rate: '+0%', pitch: '+0Hz' }, m: { rate: '-3%', pitch: '+0Hz' }, n: { rate: '+3%', pitch: '+0Hz' } };
const MAX_CHARS = 900;
const DAILY_LIMIT = Number(process.env.TTS_DAILY_LIMIT || 600); // richieste (frasi) al giorno per IP

async function underLimit(ip) {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return true;
  try {
    const { Ratelimit } = await import('@upstash/ratelimit');
    const { Redis } = await import('@upstash/redis');
    const rl = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(DAILY_LIMIT, '1 d'), prefix: 'ainstain:tts' });
    return (await rl.limit(ip)).success;
  } catch (e) { return true; } // se il limitatore non c'è, non blocca
}

async function synth(text, persona) {
  let lastErr = null;
  for (const voice of VOICES[persona] || VOICES.n) {
    try {
      const t = TONE[persona] || TONE.n;
      const r = await Promise.race([
        new EdgeTTS(text, voice, { rate: t.rate, pitch: t.pitch }).synthesize(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 8s verso il servizio vocale')), 8000)),
      ]);
      const buf = Buffer.from(await r.audio.arrayBuffer());
      if (buf.length > 800) return { buf, voice };
      lastErr = new Error('audio vuoto');
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('nessuna voce');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }

  // GET ?test=1 → diagnosi rapida (non restituisce audio)
  if (req.method === 'GET') {
    const out = {};
    await Promise.all(['f', 'm', 'n'].map(async (p) => {
      const t0 = Date.now();
      try { const r = await synth('Ciao, sono una prova della voce.', p); out[p] = { ok: true, voice: r.voice, bytes: r.buf.length, ms: Date.now() - t0 }; }
      catch (e) { out[p] = { ok: false, errore: String(e && e.message || e).slice(0, 200), ms: Date.now() - t0 }; }
    }));
    res.status(200).json(out); return;
  }
  if (req.method !== 'POST') { res.status(405).send('Method not allowed'); return; }

  const origin = String(req.headers.origin || '');
  if (origin && !/ainstain\.site$|ainstain\.vercel\.app$|localhost|127\.0\.0\.1/.test(origin.replace(/^https?:\/\//, '').replace(/:\d+$/, ''))) { res.status(403).send('Origine non consentita'); return; }

  const body = req.body || {};
  let text = String(body.text || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  const persona = ['f', 'm', 'n'].includes(body.voice) ? body.voice : 'n';
  if (!text) { res.status(400).send('Testo mancante'); return; }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'sconosciuto';
  if (!(await underLimit(ip))) { res.status(429).send('Limite giornaliero raggiunto'); return; }

  try {
    const { buf, voice } = await synth(text, persona);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Voce', voice);
    res.status(200).send(buf);
  } catch (e) {
    console.log('[tts] errore:', String(e.message || e));
    res.status(502).send('Voce non disponibile');
  }
}
