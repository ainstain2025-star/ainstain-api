import {drugGuard} from '../api/_lib/drugGuard.js';import {isRumor,rumorQuery,isNewsQuestion} from '../api/_lib/newsGuard.js';
let ko=0;const t=(n,a)=>{if(!a){ko++;console.log('KO',n)}};const U=[{role:'user',content:'Posso prendere ibuprofene e tachipirina insieme?'}];
const g=x=>drugGuard(x,U,false).text;const a=g('- **Ibuprofene**: la dose massima giornaliera è di 2400 mg (3 dosi).\n- **Paracetamolo**: la dose massima è di 4000 mg al giorno.');
t('2400',!/2400|4000/.test(a)&&/1\.200 mg/.test(a)&&/3\.000 mg/.test(a));
const b=g('| Ibuprofene | 200–400 mg | 1 200 mg |\n| Paracetamolo | 500–1 000 mg | 3 000–4 000 mg |');t('tabella',/3\.000 mg/.test(b)&&!/4 000/.test(b)&&/1 200 mg/.test(b)&&/500–1 000/.test(b));if(ko)console.log(a,b);
const r='Ho sentito che si è dimesso il presidente del Consiglio, confermi?';t('voce',isRumor(r)&&isNewsQuestion(r));t('query',/^si è dimesso il presidente del Consiglio dicembre 2026$/.test(rumorQuery(r,new Date('2026-12-31T12:00Z'))));t('mio',!isRumor('Ho sentito che mio zio si è dimesso, è vero?'));
console.log('dopo-confronto ko',ko);process.exit(ko?1:0);
