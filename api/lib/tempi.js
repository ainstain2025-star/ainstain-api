// api/lib/tempi.js — AGGIUNTO 2026-12-25 (voce A5)
// Tempo massimo complessivo delle richieste ai motori. Prima ogni motore aveva un suo limite, ma la somma (catena + attese + secondo giro) no.
// Nelle situazioni urgenti (crisi, violenza, minori, farmaci) i tempi sono molto piu' corti: se nessun motore risponde, arrivano subito i numeri di aiuto.

// Risposta in streaming: entro quando deve arrivare il primo testo.
//  deadlineAt = istante limite; provMs = massimo per singolo motore prima del primo testo; idleMs = silenzio massimo dopo l'inizio.
export function streamLimits(urgent, reqStart) {
  const now = Date.now();
  if (urgent) return { deadlineAt: Math.max(reqStart + 11000, now + 7000), provMs: 5000, idleMs: 8000 };
  return { deadlineAt: Math.min(now + 45000, Math.max(reqStart + 55000, now + 20000)), provMs: 18000, idleMs: 20000 };
}
// Chiamate non in streaming (Agente, Multi-AI): qui si aspetta la risposta intera, quindi il limite urgente e' un po' piu' largo.
export const URGENT_CALL_MS = 15000;
export const CALL_TOTAL_MS = 40000;

export function isUrgent(h) { return !!(h && (h.crisis || h.abuse || h.pills || (h.minor && h.need && h.need.length > 0))); }
export function msLeft(deadlineAt) { return deadlineAt - Date.now(); }
// Un solo motore lento non deve consumare tutto il tempo: al massimo circa meta' del totale (mai oltre 25 s, mai sotto 4 s).
export function perCallMs(deadlineAt) { return Math.min(25000, Math.max(4000, Math.round(msLeft(deadlineAt) * 0.55))); }
export function busyError(why) {
  const e = new Error('Il servizio è temporaneamente al limite di capacità: riprova tra un minuto. Se persiste, scrivici dal sito.');
  e.why = (why || []).slice(0, 8);
  return e;
}
