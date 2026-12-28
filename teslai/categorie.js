// teslai/categorie.js — le 10 categorie di valutazione (proposte da Copilot, adottate da VinDimax il 28 dic 2026)
// e i 5 gruppi operativi del router (A-E). Per ogni categoria: cosa misura, come la misuriamo noi (test riproducibili) e a quale gruppo serve.
// Stato "in-preparazione": le prove non sono ancora scritte. Le classifiche si faranno solo con le NOSTRE prove, non con benchmark pubblici (misurano l'inglese).
export const GRUPPI = [
  { id: 'A', nome: 'Uso generale', serve: 'domande generali, spiegazioni, scrittura' },
  { id: 'B', nome: 'Ragionamento avanzato', serve: 'problemi complessi, matematica, logica' },
  { id: 'C', nome: 'Programmazione', serve: 'codice, correzione di errori, sviluppo' },
  { id: 'D', nome: 'Risposta veloce', serve: 'richieste semplici e risposte rapide' },
  { id: 'E', nome: 'Riserva', serve: 'indisponibilità, errori e quote finite' },
];

export const CATEGORIE = [
  { id: 'general',   nome: 'Intelligenza generale',  misura: 'Accuratezza delle risposte generali', prova: '20 domande miste in italiano con risposta verificabile (fatti, spiegazioni brevi).', gruppi: ['A', 'D'] },
  { id: 'reasoning', nome: 'Ragionamento avanzato',  misura: 'Risolvere problemi complessi',        prova: 'Problemi logici a più passi; il risultato finale si controlla in automatico.', gruppi: ['B'] },
  { id: 'math',      nome: 'Matematica',             misura: 'Correttezza matematica',              prova: 'Esercizi con soluzione numerica, controllata dal codice (non dal giudizio di un altro modello).', gruppi: ['B'] },
  { id: 'coding',    nome: 'Programmazione',         misura: 'Generare e correggere codice',        prova: 'Compiti Python con test automatici eseguiti davvero; più correzione di un errore dato.', gruppi: ['C'] },
  { id: 'science',   nome: 'Ragionamento scientifico', misura: 'Risolvere problemi scientifici',    prova: 'Problemi di fisica e chimica con valore atteso e unità di misura da rispettare.', gruppi: ['B'] },
  { id: 'writing',   nome: 'Scrittura creativa',     misura: 'Qualità della scrittura',             prova: 'Giudice con criteri scritti + controlli automatici (lingua, lunghezza, ripetizioni).', gruppi: ['A'] },
  { id: 'italiano',  nome: 'Multilingue (con l\'italiano al centro)', misura: 'Prestazioni nelle diverse lingue', prova: 'Prova principale in ITALIANO (grammatica, registro, accenti, nessuna parola straniera estranea) e una di controllo in inglese.', gruppi: ['A', 'D', 'E'] },
  { id: 'vision',    nome: 'Multimodale',            misura: 'Comprendere immagini, audio e video', prova: 'Immagini: lettura di testi, tabelle e grafici. Audio e video: solo catalogati, non ancora usati dal chatbot.', gruppi: ['A'] },
  { id: 'agentic',   nome: 'Agenti e strumenti',     misura: 'Usare strumenti e flussi di lavoro',  prova: '10 scenari a più passi nel formato dell\'Agente (ricerca, calcolo, lettura di un link).', gruppi: ['C', 'B'] },
  { id: 'rag',       nome: 'Contesto lungo e RAG',   misura: 'Analizzare documenti e contesti lunghi', prova: 'Documento lungo con una risposta nascosta + uso corretto dei risultati web forniti.', gruppi: ['A', 'B'] },
];

// Per ogni categoria si cercano quattro posti: migliore qualità, migliore gratuito, miglior qualità/prezzo, migliore riserva.
export const POSTI = ['Migliore qualità', 'Migliore gratuito', 'Miglior qualità/prezzo', 'Migliore riserva'];
