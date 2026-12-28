// api/teslai-public.js — TeslAI: dati PUBBLICI per la pagina ainstain.site/teslai.html (28 dic 2026)
// Nessuna chiave. Espone solo ciò che è già pubblico o descrittivo: catalogo dei motori (limiti dei piani gratuiti, privacy dichiarata,
// orari di azzeramento), catalogo dei modelli, categorie, esito dell'ultima scansione e variazioni recenti dei fornitori.
// NON espone: consumi, numero di richieste o utenti, domande, chiavi, IP.
export const config = { runtime: 'edge' };

import { redisPipeline } from './lib/reqlog.js';
import { CATALOG, TESTI_PUBBLICI } from '../teslai/catalog.js';
import { MODELLI } from '../teslai/modelli.js';
import { CATEGORIE, GRUPPI, POSTI } from '../teslai/categorie.js';
import { prossimoAzzeramento, testoRipristino } from '../teslai/reset.js';

const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' };

export default async function handler() {
  const ora = new Date();
  let ultima = null, variazioni = [];
  try {
    const r = await redisPipeline([['GET', 'teslai:lastscan'], ['LRANGE', 'teslai:changes', '0', '29']]);
    ultima = r[0] && r[0].result ? JSON.parse(r[0].result) : null;
    variazioni = ((r[1] && r[1].result) || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean)
      .map(v => ({ at: v.at, sev: v.sev, prov: v.prov, modello: v.modello || '', testo: v.testo }));
  } catch (e) { /* Redis non raggiungibile: la pagina mostra il catalogo senza scansione */ }

  const motori = CATALOG.map(c => {
    const g = c.azzeramento && c.azzeramento.giorno;
    const p = g && g !== 'ignoto' && g !== 'una-tantum' ? prossimoAzzeramento(g, ora, { certo: c.azzeramento.certo }) : null;
    return {
      id: c.id, nome: c.nome, stato: c.stato, regione: c.regione, addestra: c.addestra, privacy: (TESTI_PUBBLICI[c.id] || {}).privacy || '',
      limiti: c.limiti, note: (TESTI_PUBBLICI[c.id] || {}).nota || '', verificato: c.verificato,
      azzeramento: p && p.at ? testoRipristino(p.at, p.certo, ora) : (g === 'una-tantum' ? 'non si azzera (credito che finisce)' : 'non ancora verificato'),
      azzeramentoCerto: !!(c.azzeramento && c.azzeramento.certo),
    };
  });
  const body = {
    at: ora.toISOString(), fase: 'Fase 1: sola lettura. TeslAI osserva e segnala, non decide ancora le risposte del chatbot.',
    motori, modelli: MODELLI, categorie: CATEGORIE, gruppi: GRUPPI, posti: POSTI,
    ultimaScansione: ultima ? { at: ultima.at, gravita: ultima.gravita, variazioni: ultima.variazioni } : null,
    variazioni,
  };
  return new Response(JSON.stringify(body), { headers: H });
}
