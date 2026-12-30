import { streamClean, agentCodeFix } from '../api/_lib/agentCode.js';
let ko = 0; const eq = (n, a, b) => { if (a !== b) { ko++; console.log('KO', n, JSON.stringify(a)); } };
const run = (t, k) => { let o = ''; const c = streamClean(x => o += x); for (let i = 0; i < t.length; i += k) c.push(t.slice(i, i + k)); c.flush(); return o; };
for (const k of [1, 2, 3, 5, 9, 500]) {
  const code = 'Ecco:\n```python\nx = lista[inizio:fine:passo]\ny = a[b:codice:c]\n```\nFine: vedi https://a.it alle 10:30.';
  eq('codice intatto ' + k, run(code, k), code);
  eq('dopo codice ' + k, run('```js\na\n```\n:lampadina: ok', k), '```js\na\n```\n ok');
  eq('sole ' + k, run('Notizia. :sole:   \nOre 10:30:00 ok, a:b:c resta', k).replace(/ +/g, ' '), 'Notizia. \nOre 10:30:00 ok, a:b:c resta');
  eq('inline ' + k, run('usa `s[a:codice:2]` qui', k), 'usa `s[a:codice:2]` qui');
  eq('segnaposto ' + k, run(':lampadina: Ciao :codice: ok :lampadina', k).replace(/ +/g, ' ').trim(), 'Ciao ok');
  eq('citazione ' + k, run('Attacco confermato【Sky TG24】. Poi.', k), 'Attacco confermato. Poi.');
}
eq('finta', agentCodeFix('```python\nfrom claude import Claude\n```').includes('pip install anthropic'), true);
eq('vera', agentCodeFix('```python\nfrom anthropic import Anthropic\n```'), '');
eq('agent sdk', agentCodeFix('```python\nimport claude_agent_sdk\nfrom claude_agent_sdk import query\n```'), '');
eq('testo', agentCodeFix('import claude senza codice'), '');
console.log(ko ? ko + ' KO' : 'TUTTE OK');
