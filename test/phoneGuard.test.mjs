import {cleanPhones as c} from '../api/_lib/phoneGuard.js';
let ko=0;const A='112, Telefono Amico 02 2327 2327',t=(n,x)=>{if(!x){ko++;console.log('KO',n)}};
for(const s of [true,false]) for(const f of ['Un anno luce corrisponde a circa 9.460.730.472.580 chilometri.','La Terra ha 8.200.000.000 abitanti.','La Luna dista 149.597.870 km.','Chiama il 02 2327 2327.','Dal 12/03/2026 al 15/03/2026.']) t(s+' resta '+f,c(f,A,s)===f);
for(const s of [true,false]) for(const f of ['Chiama il 800 900 900.','Inoltra al numero +39 800 900 900.','Telefono 800.111.222.','Scrivi su WhatsApp al 333 1234567.','Contatta lo 081 555 1234.']) t(s+' via '+f,c(f,A,s)==='');
for(const f of ['Il codice EAN è 8001234567890.','Il risultato è 9460730472580.','La matricola è 123456789.']) t('codice '+f,c(f,A,false)===f);
t('severo',c('Prova 800111222.',A,true)==='');
console.log('phoneGuard ko',ko);process.exit(ko?1:0);
