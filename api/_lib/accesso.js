// 2/1/2027 — chi puo' usare chat_v2 e con quali limiti. STESSE regole e STESSI contatori di chat.js:
// un messaggio gratuito vale uno, che arrivi dalla vecchia o dalla nuova chat.
// C = funzioni comuni di chat.js; lim = { abuso, abusoPremium, gratis } (Upstash). Se Redis non risponde si lascia passare, come in chat.js.
export async function accesso({ req, messages, C, lim, env = process.env }) {
  const no = (status, o, extra) => ({ no: { status, corpo: o, extra: extra || {} } });
  const premium = await C.verifyPremiumToken(req), ip = C.getClientIp(req); // true · 'limited' · false
  const prova = !!env.TEST_TOKEN && req.headers.get('x-ainstain-test') === env.TEST_TOKEN;
  const r = { premium, ip, prova, chiave: '' };
  try {
    const a = await (premium ? lim.abusoPremium : lim.abuso).limit(ip);
    if (a && a.success === false) { const s = Math.max(1, Math.min(60, Math.ceil(((a.reset || Date.now() + 15000) - Date.now()) / 1000))); return { ...r, ...no(429, { error: 'Troppe richieste in poco tempo. Rallenta un attimo.', rateLimited: true, retryAfter: s }, { 'Retry-After': String(s) }) }; }
  } catch {}
  if (!premium && !prova && (C.byokOn() || env.BYOK_TEST_EMAILS)) { // piano Free con la chiave Groq personale
    const acc = await C.verifyAccountToken(req);
    if (C.byokOn() || C.byokTester(acc && acc.email)) {
      if (!acc) return { ...r, ...no(401, { error: 'Per usare AInstAIn registrati o accedi con la tua email.', needLogin: true }) };
      r.chiave = C.readUserGroqKey(req);
      if (!r.chiave) return { ...r, ...no(403, { error: 'Attiva il tuo motore gratuito: manca la tua chiave Groq.', needKey: true }) };
    }
  }
  // il tetto giornaliero si conta solo quando serve un motore: i testi fissi (farmaci, data e ora) non consumano messaggi
  r.conta = async () => {
    if (!premium && !prova && !r.chiave) {
      try { const g = await lim.gratis.limit(ip); if (g && g.success === false) return no(429, { error: 'Hai raggiunto il limite giornaliero di messaggi Free. Passa a Premium per continuare senza limiti.', rateLimited: true, limitReached: true }); } catch {}
    }
    if (premium === 'limited') {
      const n = await C.bumpDaily('ainstain:cap:lim-msg:' + C.dayKey() + ':' + ip);
      if (n > C.CAP_LIM_MSG()) return no(429, { error: 'Hai usato tutti i messaggi di oggi del tuo accesso di prova (' + C.CAP_LIM_MSG() + '). Si ricaricano domani.', rateLimited: true, limitedCapReached: true });
    }
    return null;
  };
  // ricerche web: un solo conteggio per messaggio; oltre il tetto si usano i motori di ricerca senza chiave, mai un rifiuto
  let web; r.webEsaurito = () => web || (web = (async () => {
    if (prova) return false;
    const g = await C.bumpDaily('ainstain:cap:web:' + C.dayKey()), u = g ? await C.bumpDaily('ainstain:cap:webip:' + C.dayKey() + ':' + ip) : 0;
    return !!((g && g > C.CAP_WEB_GLOBAL()) || (u && u > C.CAP_WEB_IP()));
  })());
  return r;
}
