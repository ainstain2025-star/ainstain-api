import { dateReply as d, linguaNota as l, pasqua, calendario } from '../api/_lib/dateGuard.js';
const now = new Date('2027-01-02T08:42:00Z'); let ko = 0; const t = (q, x) => { const r = d(q, now), ok = x === null ? r === null : r && r.includes(x); if (!ok) { ko++; console.log('KO', q, '=>', r, '| atteso', x); } };
t('Che ore sono?', '09:42'); t('Che ora è adesso a New York?', '03:42'); t('Che ore sono in questo momento a Tokyo?', '17:42'); t('che ore sono a Gragnano?', null);
t('Che giorno è oggi?', 'sabato 2 gennaio 2027'); t('Dimmi la data di oggi con il giorno della settimana', 'sabato 2 gennaio'); t('Oggi che giorno della settimana è? E la data?', 'sabato 2 gennaio');
t('Che giorno è domani? Data e giorno della settimana', 'domenica 3 gennaio'); t('Che giorno era ieri? Data e giorno della settimana', 'venerdì 1 gennaio'); t('Che giorno sarà dopodomani? Data e giorno della settimana', 'lunedì 4 gennaio');
t('Quanti giorni mancano a Natale 2027?', '357'); t('Quanti giorni mancano al 1 giugno 2027?', '150'); t('Tra quanti giorni è Ferragosto 2027?', '225'); t('quanti giorni mancano a Natale', '357'); t('quanti giorni mancano a Pasqua?', '28 marzo 2027');
t('Che giorno della settimana sarà il 25 dicembre 2027?', 'sabato 25'); t('Il 1 maggio 2027 che giorno della settimana è?', 'sabato 1'); t('Che giorno della settimana era il 9 luglio 2006?', 'domenica 9');
for (const q of ['Che giorno è la festa della mamma?', 'Che ore sono le migliori per correre?', 'Quanti giorni mancano alla consegna del mio pacco?', 'Che giorno è nato Dante?', 'Che tempo fa domani?', 'Che giorno è il compleanno di Totti?', 'Quanti giorni mancano al 31 febbraio 2027?', 'Ciao', 'domani che faccio?', 'Che giorno è oggi e che tempo fa?', 'che data era la caduta di Roma']) t(q, null);
if (pasqua(2026).toISOString().slice(0, 10) !== '2026-04-05' || pasqua(2024).toISOString().slice(0, 10) !== '2024-03-31') { ko++; console.log('KO pasqua'); }
if (!/domani domenica 3 gennaio 2027/.test(calendario(now))) { ko++; console.log('KO calendario'); }
const L = (q, x) => { const r = l([].concat(q)); if (x ? !r.includes('scrive in ' + x) : r) { ko++; console.log('KO lingua', q, r.slice(0, 120)); } };
for (const q of ['What is the best way to learn a new language? Give me a few tips.', 'Why is the sky blue?', 'Can you explain what inflation is?', 'Now answer in English: what is inflation?']) L(q, 'inglese');
for (const q of ['¿Por qué el cielo es azul?', '¿Puedes explicarme qué es la inflación?', 'Dame algunos consejos para dormir mejor, por favor']) L(q, 'spagnolo');
for (const q of ['Pourquoi le ciel est-il bleu ?', 'Donne-moi quelques conseils pour mieux dormir, s’il te plaît']) L(q, 'francese'); L('Was ist Inflation? Erkläre es mir bitte kurz.', 'tedesco');
for (const q of ['Traduci in inglese: Il gatto è sul tavolo', 'Ciao', 'Chi ha scritto The Wall?', 'Dove dormire a Roma spendendo poco?', 'Recensione di The Last of Us', 'iPhone 17 vs Galaxy S26', 'meteo Napoli', 'Che cosa significa "what is the matter"?', 'Spiegami le regole del poker', 'la casa de papel', 'Cos’è il machine learning?', 'qunti giorni ha un ano bisestle']) L(q, '');
L(['Rispondi in italiano', 'What is the best thing to do in the morning?'], '');
console.log('dateGuard ko', ko); process.exit(ko ? 1 : 0);
