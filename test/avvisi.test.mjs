import assert from 'node:assert';
import { frasiLimiti, confrontaFrasi, scansiona } from '../teslai/scanner.js';
const base = 'Menu home docs. '.repeat(60) + 'Free models allow 50 requests per day. You can make 20 requests per minute. ';
const db = {}; let testo = base;
const giro = async () => { const r = await scansiona({ env: {}, fetch: async () => new Response(testo), now: () => new Date(), carica: async k => db[k] || null }, { fonti: [] }); for (const [k, v] of Object.entries(r.salvare.pagine)) db['pagina:' + k] = v; return r; };
db['pagina:or-limiti'] = { h: 'vecchia', len: 5 };                       // formato di ieri: nessun falso avviso al primo giro
assert.equal((await giro()).variazioni.length, 0);
testo = base + 'Nuovo menu e nuova grafica del sito, ciao.'; assert.equal((await giro()).variazioni.length, 0); // cambia la grafica
testo = base.replace('50 requests', '30 requests'); const r = await giro();
assert.equal(r.gravita, 'avviso'); const v = r.variazioni.find(x => x.prov === 'OpenRouter, limiti');
assert.match(v.testo, /Prima: «.*50 requests.*Adesso: «.*30 requests/); console.log(v.prov + ': ' + v.testo);
assert.equal(confrontaFrasi(['a'], ['a']).nuove.length, 0); const md = n => 'x\n| Credits | RPM | RPD |\n| Less than 10 | 20 | ' + n + ' |\n', html = n => '<table><tr><td>openai/gpt-oss-120b</td><td>10</td><td>' + n + '</td></tr></table>';
for (const f of [md, html]) { const d = confrontaFrasi(frasiLimiti(f(50)), frasiLimiti(f(30))); assert.equal(d.nuove.length, 1); assert.equal(d.tolte.length, 1); console.log(d.tolte[0], '->', d.nuove[0]); }
console.log('avvisi OK');
