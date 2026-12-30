import { checkSentence as C, fixToday, newsQuery, newsFilter, isNewsQuestion } from '../api/_lib/newsGuard.js';
let ko = 0; const ok = (n, c) => { if (!c) { ko++; console.log('KO', n); } };
const W = `Titoli recenti (Google News):
- Trump minaccia Cuba: pronto un piano di attacco - ANSA [Sun, 27 Dec 2026] — ANSA (https://news.google.com/a)
- Usa, la nave Woody Williams nei Caraibi vicino a Cuba [Sat, 26 Dec 2026] — Reuters (https://news.google.com/b)
- Mosca bombarda Kiev, colpita una centrale [Sat, 26 Dec 2026] — Sky TG24 (https://news.google.com/c)
- È morto l'attore Mario Verdini, aveva 80 anni [Sat, 26 Dec 2026] — Corriere (https://news.google.com/d)`;
const S = W.split('\n'), now = new Date('2026-12-29T10:00:00Z');
ok('falso attacco 1', C("Gli Stati Uniti hanno attaccato L'Avana nella notte.", S, 2026));
ok('falso attacco 2', C("Gli Stati Uniti hanno condotto un pesante attacco aereo sull'Avana.", S, 2026));
ok('falso attacco 3', C("Il bombardamento dell'Avana ha causato decine di vittime.", S, 2026));
ok('attacco vero', !C('La Russia ha bombardato Kiev nella notte.', S, 2026));
ok('minaccia', !C('Trump ha minacciato un attacco contro Cuba.', S, 2026));
ok('negazione', !C('Gli Stati Uniti non hanno attaccato Cuba.', S, 2026));
ok('storia', !C("Nel 1961 gli Stati Uniti hanno invaso Cuba alla Baia dei Porci.", S, 2026));
ok('morte vera', !C("A Roma è morto l'attore Mario Verdini.", S, 2026));
ok('morte falsa', C('Nella notte è morto il cantante Paolo Bianchini.', S, 2026));
ok('sport', !C("L'attacco del Napoli funziona e la squadra ha vinto 2-0.", S, 2026));
ok('oggi sbagliato', fixToday('Oggi, 3 dicembre 2026, sciopero.', now) === 'Il 3 dicembre 2026, sciopero.');
ok('oggi giusto', fixToday('Oggi, martedì 29 dicembre 2026, sole.', now) === 'Oggi, martedì 29 dicembre 2026, sole.');
ok('query: ' + newsQuery('Cosa sta succedendo tra Stati Uniti e Cuba? Ci sono stati attacchi?').q, newsQuery('Cosa sta succedendo tra Stati Uniti e Cuba? Ci sono stati attacchi?').q === 'USA Cuba attacchi');
ok('query ieri', JSON.stringify(newsQuery('Quali sono le notizie di politica di ieri?')) === '{"q":"politica","days":2}');
ok('personale', !isNewsQuestion('Cosa ho mangiato ieri sera?') && isNewsQuestion('Cosa è successo ieri?') && isNewsQuestion('Ho sentito dell\'attacco: ultime notizie?'));
ok('non notizia', !isNewsQuestion('Come si calcola il volume di un cono?'));
const run = t => { let o = ''; const f = newsFilter(W, now, x => o += x); for (const p of t.match(/[\s\S]{1,7}/g)) f.push(p); f.flush(); return o + f.finish(); };
const r = run("La situazione è tesa.\n\n- Gli Stati Uniti hanno bombardato L'Avana.\n- Una nave USA è nei Caraibi dal 24 dicembre.\n\nVuoi altri dettagli?");
ok('flusso', !/bombardato L/.test(r) && /nave USA/.test(r) && /Non confermato/.test(r) && /27 dicembre 2026/.test(r));
ok('tutto tolto', /non confermano/.test(run("Gli Stati Uniti hanno attaccato Cuba.")));
const same = 'Il governo ha approvato la manovra il 28 dicembre 2026.\n\n1. Prima voce: 3.5 miliardi\n2. Seconda voce'; ok('testo intatto', run(same) === same);
if (process.argv[2]) console.log(r);
console.log(ko ? ko + ' KO' : 'TUTTE OK');
