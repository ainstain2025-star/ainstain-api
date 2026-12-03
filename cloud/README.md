# Dati e script per i compiti automatici (senza PC)

Questa cartella contiene i dati che i compiti programmati di Claude aggiornano nel cloud,
cosi' non servono piu' file sul PC di VinDimax.

- `llm-data.js` — catalogo della pagina llm.html (copia del 3/12/2026, ultimo aggiornamento dati: 25/10/2026).
  La verifica mensile aggiorna `aggiornato` e le date `ver` solo delle voci controllate su fonti ufficiali,
  poi apre/aggiorna il branch `dati-cloud-*` e avvisa. Il file va poi copiato nella cartella del sito e pubblicato
  con pubblica.bat (o con l'invio automatico, quando sara' attivo).

Regole: nessun commit su `main` da compiti automatici; nessuna chiave o credenziale in questa cartella.
