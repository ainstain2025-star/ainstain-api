// api/lib/teslai/reset.js — TeslAI: quando torna disponibile una quota (28 dic 2026)
// Funzioni pure, senza rete: facili da provare.

const DAY = 86400000;

// Prossimo azzeramento di una regola. Restituisce { at: Date|null, certo: bool }.
//   regola.tipo: 'giorno-utc' | 'mobile' | 'una-tantum' | 'ignoto'
export function prossimoAzzeramento(tipo, ora = new Date(), opz = {}) {
  const t = ora.getTime();
  if (tipo === 'giorno-utc') {
    const next = Date.UTC(ora.getUTCFullYear(), ora.getUTCMonth(), ora.getUTCDate()) + DAY;
    return { at: new Date(next), certo: !!opz.certo };
  }
  if (tipo === 'mobile') return { at: new Date(t + (opz.secondi || 60) * 1000), certo: false };
  return { at: null, certo: false };
}

// Il PRIMO momento in cui almeno un motore torna disponibile. motori = [{ id, ripristino: Date|null, certo }]
// Se nessuno ha un orario noto, restituisce null (il messaggio all'utente dovrà dire "non so quando": mai inventare).
export function primoRitorno(motori) {
  const noti = motori.filter(m => m.ripristino instanceof Date && !isNaN(m.ripristino));
  if (!noti.length) return null;
  noti.sort((a, b) => a.ripristino - b.ripristino);
  const primo = noti[0];
  return { id: primo.id, at: primo.ripristino, certo: !!primo.certo, nessunoCertoPrima: !noti.some(m => m.certo && m.ripristino <= primo.ripristino) };
}

// Testo per l'utente: "tra 12 secondi", "alle 01:00 di domani (ora italiana)", sempre con "circa" se non certo.
export function testoRipristino(at, certo, ora = new Date()) {
  if (!(at instanceof Date) || isNaN(at)) return 'non so ancora quando tornerà disponibile';
  const s = Math.max(0, Math.round((at - ora) / 1000));
  const circa = certo ? '' : 'circa ';
  if (s < 90) return 'tra ' + circa + s + ' secondi';
  if (s < 3600) return 'tra ' + circa + Math.round(s / 60) + ' minuti';
  const fmt = (o) => new Intl.DateTimeFormat('it-IT', Object.assign({ timeZone: 'Europe/Rome' }, o)).format(at);
  const giorno = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' });
  const oggi = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ora);
  const domani = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ora.getTime() + DAY));
  const hhmm = fmt({ hour: '2-digit', minute: '2-digit' });
  const quando = giorno === oggi ? 'oggi' : giorno === domani ? 'domani' : 'il ' + giorno;
  return 'alle ' + hhmm + ' di ' + quando + ' (ora italiana)' + (certo ? '' : ', orario stimato');
}
