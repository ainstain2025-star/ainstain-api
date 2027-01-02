import { accesso } from '../api/_lib/accesso.js';
let ko = 0; const t = (n, x) => { if (!x) { ko++; console.log('KO', n); } };
const si = { limit: async () => ({ success: true }) }, no = { limit: async () => ({ success: false, reset: Date.now() + 20000 }) }, rotto = { limit: async () => { throw new Error('redis'); } };
const fai = async ({ premium = false, lim = {}, hd = {}, env = {}, byok = false, conti = {} }) => {
  const visti = {}, usati = [];
  const L = (n, d) => ({ limit: ip => { usati.push(n); return (lim[n] || d).limit(ip); } });
  const C = { verifyPremiumToken: async () => premium, getClientIp: () => '1.2.3.4', byokOn: () => byok, byokTester: () => false, verifyAccountToken: async () => hd.acc ? { email: 'a@b.it' } : null, readUserGroqKey: () => hd.key || '', bumpDaily: async k => { const p = k.replace(/\d{4}-\d\d-\d\d/, 'G'); visti[p] = (visti[p] || 0) + 1; return (conti[p] || 0) + visti[p]; }, dayKey: () => '2027-01-02', CAP_LIM_MSG: () => 30, CAP_WEB_GLOBAL: () => 30, CAP_WEB_IP: () => 10 };
  const r = await accesso({ req: new Request('https://x', { headers: hd.test ? { 'x-ainstain-test': hd.test } : {} }), messages: [], C, lim: { abuso: L('abuso', si), abusoPremium: L('abusoPremium', si), gratis: L('gratis', si) }, env });
  return { r, visti, usati };
};
let x = await fai({}); t('gratuito passa', !x.r.no); t('tetto non ancora contato', !x.usati.includes('gratis')); t('messaggio contato', await x.r.conta() === null && x.usati.filter(u => u === 'gratis').length === 1); t('abuso gratuito', x.usati[0] === 'abuso');
x = await fai({ lim: { gratis: no } }); { const c = await x.r.conta(); t('tetto gratuito', c.no.status === 429 && c.no.corpo.limitReached && /limite giornaliero/.test(c.no.corpo.error)); }
x = await fai({ lim: { abuso: no } }); t('troppe richieste', x.r.no.status === 429 && x.r.no.extra['Retry-After'] >= 1 && x.r.no.corpo.retryAfter <= 60);
x = await fai({ lim: { abuso: rotto, gratis: rotto } }); t('redis rotto: passa', !x.r.no && await x.r.conta() === null);
x = await fai({ premium: true }); t('premium senza tetto', await x.r.conta() === null && x.usati.join() === 'abusoPremium');
x = await fai({ premium: 'limited', conti: { 'ainstain:cap:lim-msg:G:1.2.3.4': 30 } }); t('accesso di prova finito', (await x.r.conta()).no.corpo.limitedCapReached);
x = await fai({ premium: 'limited' }); t('accesso di prova ok', await x.r.conta() === null && !x.usati.includes('gratis'));
x = await fai({ env: { TEST_TOKEN: 'z' }, hd: { test: 'z' }, lim: { gratis: no }, byok: true }); t('richiesta di test', !x.r.no && await x.r.conta() === null && await x.r.webEsaurito() === false && !Object.keys(x.visti).length);
x = await fai({ hd: { test: '' }, lim: { gratis: no } }); t('senza TEST_TOKEN nessun passaggio', (await x.r.conta()).no);
x = await fai({ byok: true }); t('chiave: serve account', x.r.no.status === 401); x = await fai({ byok: true, hd: { acc: 1 } }); t('chiave: serve chiave', x.r.no.status === 403);
x = await fai({ byok: true, hd: { acc: 1, key: 'gsk_x' }, lim: { gratis: no } }); t('chiave: nessun tetto nostro', x.r.chiave === 'gsk_x' && await x.r.conta() === null);
x = await fai({}); await x.r.webEsaurito(); await x.r.webEsaurito(); t('web contato una volta', x.visti['ainstain:cap:web:G'] === 1 && x.visti['ainstain:cap:webip:G:1.2.3.4'] === 1);
x = await fai({ conti: { 'ainstain:cap:webip:G:1.2.3.4': 10 } }); t('web oltre il tetto', await x.r.webEsaurito() === true);
console.log('accesso ko', ko); process.exit(ko ? 1 : 0);
