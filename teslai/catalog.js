// api/lib/teslai/catalog.js — TeslAI, fase 1 (28 dic 2026)
// Catalogo dei motori (fornitori) con limiti, orario di azzeramento e privacy.
// REGOLA: ogni dato ha una data di verifica e una fonte. Quello che non è verificato è scritto "ignoto" o certo:false:
// TeslAI NON deve mai mostrare all'utente come certo un orario che qui è certo:false.
// Si aggiorna a mano (o su proposta dell'agente settimanale) e viene confrontato ogni notte con le liste reali dei fornitori.

// tipo di azzeramento:
//   'giorno-utc'  si azzera ogni giorno a mezzanotte UTC (01:00 in Italia d'inverno, 02:00 d'estate)
//   'mobile'      finestra scorrevole (ogni richiesta "scade" dopo N secondi)
//   'una-tantum'  non si azzera: credito che finisce
//   'ignoto'      non verificato
export const CATALOG = [
  {
    id: 'groq', nome: 'Groq', stato: 'attivo', regione: 'USA', addestra: 'no',
    privacy: 'Dichiara di non addestrare sui dati dell\'API (da riverificare nel testo privacy).',
    limiti: [
      { modello: 'openai/gpt-oss-120b', rpm: 10, rpd: 100, tpm: 8000, tpd: 200000 },
      { modello: 'openai/gpt-oss-20b',  rpm: 10, rpd: 100, tpm: 8000, tpd: 200000 },
      { modello: 'qwen/qwen3.8-27b',    rpm: 10, rpd: 100, tpm: 8000, tpd: 200000 },
    ],
    note: 'Limiti per organizzazione E per modello: ogni modello ha il suo contenitore. Le risposte portano gli header x-ratelimit-reset-* e retry-after.',
    azzeramento: { giorno: 'giorno-utc', minuto: 'mobile', certo: false, nota: 'Orario giornaliero preso dai commenti del nostro codice; TeslAI lo conferma leggendo gli header.' },
    verificato: '2026-12-28', fonti: ['https://console.groq.com/docs/rate-limits'],
    scan: { lista: 'groq' },
  },
  {
    id: 'cloudflare', nome: 'Cloudflare Workers AI', stato: 'attivo', regione: 'globale', addestra: 'no',
    privacy: 'Dichiara di non usare i contenuti per addestrare e zero data retention.',
    limiti: [{ modello: '@cf/openai/gpt-oss-120b', neuronGiorno: 10000 }],
    note: 'Quota giornaliera unica in neuron per TUTTO il sito (condivisa con altri usi). Oltre il tetto la richiesta fallisce, non si paga. Spento se mancano CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID.',
    azzeramento: { giorno: 'giorno-utc', certo: false, nota: 'Azzeramento 00:00 UTC come da commento in chat.js; da confermare.' },
    verificato: '2026-12-28', fonti: ['https://developers.cloudflare.com/workers-ai/platform/pricing/'],
    scan: null,
  },
  {
    id: 'ovh', nome: 'OVHcloud AI Endpoints (anonimo)', stato: 'attivo', regione: 'Francia', addestra: 'no',
    privacy: 'Dichiara che i dati non sono mai usati per addestrare.',
    limiti: [
      { modello: 'Meta-Llama-3_3-70B-Instruct', rpm: 2 },
      { modello: 'DeepSeek-V4.1-Flash-1017', rpm: 2 },
    ],
    note: '2 richieste al minuto per IP e per modello. Dal nostro server l\'IP è uno solo, quindi il limite è probabilmente condiviso da tutti gli utenti (da misurare). Con chiave: 400 richieste al minuto per progetto e modello.',
    azzeramento: { minuto: 'mobile', certo: false, nota: 'Finestra al minuto.' },
    verificato: '2026-12-28', fonti: ['https://www.ovhcloud.com/en/public-cloud/ai-endpoints/'],
    scan: { lista: 'ovh' },
  },
  {
    id: 'openrouter', nome: 'OpenRouter (modelli gratuiti)', stato: 'attivo', regione: 'varia', addestra: 'dipende',
    privacy: 'Dipende dal modello e dall\'impostazione dell\'account: molti modelli gratuiti possono addestrare sui dati.',
    limiti: [{ modello: 'openrouter/free', rpm: 20, rpd: 50, nota: '1.000 al giorno con almeno 10 crediti caricati' }],
    note: 'Con openrouter/free il modello è scelto a caso da OpenRouter: qualità non prevedibile.',
    azzeramento: { giorno: 'ignoto', minuto: 'mobile', certo: false, nota: 'Orario di azzeramento giornaliero DA VERIFICARE.' },
    verificato: '2026-12-28', fonti: ['https://openrouter.ai/docs/api-reference/limits'],
    scan: { lista: 'openrouter' },
  },
  {
    id: 'gemini', nome: 'Google Gemini (piano gratuito)', stato: 'attivo', regione: 'USA', addestra: 'si',
    privacy: 'Nel piano gratuito i contenuti possono servire a migliorare i prodotti Google (eccezione SEE/UK/CH da verificare).',
    limiti: [{ modello: 'gemini-3.8-flash', nota: 'limiti per progetto, non pubblicati qui' }],
    note: 'In produzione i log mostrano gemini-3.1-flash-lite: probabile sostituzione tramite la variabile GEMINI_MODEL su Vercel (da leggere).',
    azzeramento: { giorno: 'ignoto', certo: false, nota: 'Orario di azzeramento DA VERIFICARE (non ipotizzare).' },
    verificato: '2026-12-28', fonti: ['https://ai.google.dev/gemini-api/docs/rate-limits'],
    scan: { lista: 'gemini' },
  },
  {
    id: 'scaleway', nome: 'Scaleway Generative APIs', stato: 'spento', regione: 'Francia', addestra: 'no',
    privacy: 'Fornitore europeo; da riverificare il testo.',
    limiti: [{ modello: 'llama-3.3-70b-instruct', nota: '1.000.000 di token una tantum, solo nuovi clienti professionali con metodo di pagamento' }],
    note: 'Spento: manca SCALEWAY_API_KEY. Il credito gratuito è una prova (circa 170-200 messaggi), non una quota.',
    azzeramento: { giorno: 'una-tantum', certo: true, nota: 'Non si azzera.' },
    verificato: '2026-12-28', fonti: ['https://www.scaleway.com/en/pricing/model-as-a-service/'],
    scan: { lista: 'scaleway' },
  },
  {
    id: 'cerebras', nome: 'Cerebras', stato: 'candidato', regione: 'USA', addestra: 'no',
    privacy: 'Dichiara di non addestrare.',
    limiti: [{ modello: 'gpt-oss-120b / qwen-3.8-27b', rpm: 5, nota: '5 dollari di crediti per 30 giorni, richiede carta' }],
    note: 'Prova a scadenza, non una quota ricorrente. Dati di alcune fonti sono in conflitto.',
    azzeramento: { giorno: 'una-tantum', certo: false, nota: 'Scade 30 giorni dopo l\'assegnazione.' },
    verificato: '2026-12-28', fonti: ['https://www.cerebras.ai/pricing'],
    scan: null,
  },
  {
    id: 'zai', nome: 'Z.ai (GLM-4.7-Flash)', stato: 'candidato', regione: 'Cina', addestra: 'ignoto',
    privacy: 'Società cinese: i dati andrebbero fuori dall\'UE. Da dichiarare esplicitamente.',
    limiti: [{ modello: 'GLM-4.7-Flash', nota: 'gratuito, limiti non pubblicati (circa 1 richiesta al secondo, 1 alla volta)' }],
    note: 'Candidato come riserva; da provare in italiano.',
    azzeramento: { giorno: 'ignoto', certo: false, nota: 'Da verificare.' },
    verificato: '2026-12-28', fonti: ['https://docs.z.ai/'],
    scan: null,
  },
  {
    id: 'nvidia', nome: 'NVIDIA API Catalog (build.nvidia.com)', stato: 'escluso', regione: 'USA', addestra: 'ignoto',
    privacy: 'Il testo ufficiale non dice se addestra sui dati.',
    limiti: [{ modello: 'molti', rpm: 40, nota: 'circa 40 richieste al minuto, variabile per modello e traffico; non pubblicato' }],
    note: 'Escluso dal servizio: l\'accesso gratuito vale per sviluppo e prova, la produzione richiede NVIDIA AI Enterprise. Va bene solo per provare modelli.',
    azzeramento: { giorno: 'ignoto', certo: false, nota: 'Limite al minuto.' }, verificato: '2026-12-28', fonti: ['https://forums.developer.nvidia.com/'], scan: null,
  },
  {
    id: 'minimax', nome: 'MiniMax', stato: 'a-pagamento', regione: 'Cina', addestra: 'ignoto',
    privacy: 'Da verificare.', limiti: [{ modello: 'MiniMax-M4', nota: '0,80 / 3,10 $ per milione di token; nessun piano gratuito dichiarato' }],
    note: 'Solo catalogo.', azzeramento: { giorno: 'ignoto', certo: false, nota: '' }, verificato: '2026-12-28', fonti: ['https://platform.minimax.io/docs/guides/pricing-paygo'], scan: null,
  },
  {
    id: 'moonshot', nome: 'Moonshot AI (Kimi)', stato: 'a-pagamento', regione: 'Cina', addestra: 'ignoto',
    privacy: 'Da verificare.', limiti: [{ modello: 'kimi-k3.1-pro', nota: 'API a pagamento' }],
    note: 'Solo catalogo.', azzeramento: { giorno: 'ignoto', certo: false, nota: '' }, verificato: '2026-12-28', fonti: [], scan: null,
  },
  {
    id: 'sambanova', nome: 'SambaNova', stato: 'disattivato', regione: 'USA', addestra: 'ignoto',
    privacy: '', limiti: [], note: 'Disattivato dal 3 dicembre: risponde 402 (serve un metodo di pagamento).',
    azzeramento: { giorno: 'ignoto', certo: false, nota: '' }, verificato: '2026-12-03', fonti: [], scan: null,
  },
  {
    id: 'mistral', nome: 'Mistral', stato: 'disattivato', regione: 'Francia', addestra: 'ignoto',
    privacy: '', limiti: [], note: 'Piano Free senza API (402), a pagamento dal 1 gennaio. Tolto dalla catena il 12 dicembre.',
    azzeramento: { giorno: 'ignoto', certo: false, nota: '' }, verificato: '2026-12-28', fonti: ['https://docs.mistral.ai/'],
    scan: null,
  },
];

// Modelli oggi nella catena di chat.js: se spariscono o cambiano prezzo, la variazione è "importante".
export const MODELLI_IN_USO = [
  'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b',
  'Meta-Llama-3_3-70B-Instruct', 'DeepSeek-V4.1-Flash-1017',
  'gemini-3.8-flash', 'llama-3.3-70b-instruct',
];

// Pagine di condizioni da tenere d'occhio (limiti, prezzi, piani gratuiti). Servono a segnalare "questa pagina è cambiata": è un
// avviso da guardare, non una prova (le pagine dinamiche possono cambiare per motivi irrilevanti).
export const PAGINE_DA_OSSERVARE = [
  { id: 'groq-limiti',   url: 'https://console.groq.com/docs/rate-limits' },
  { id: 'cf-prezzi',     url: 'https://developers.cloudflare.com/workers-ai/platform/pricing/' },
  { id: 'or-limiti',     url: 'https://openrouter.ai/docs/api-reference/limits.md' }, // versione di solo testo: niente menu e codice che cambiano ogni giorno
  { id: 'gemini-limiti', url: 'https://ai.google.dev/gemini-api/docs/rate-limits.md.txt' },
  { id: 'ovh-gratis',    url: 'https://www.ovhcloud.com/en/public-cloud/ai-endpoints/' },
  { id: 'scw-prezzi',    url: 'https://www.scaleway.com/en/pricing/model-as-a-service/' },
];

// Testi per la pagina PUBBLICA (ainstain.site/teslai.html): niente nomi di variabili, chiavi o dettagli interni del nostro server.
// Se un motore non compare qui, la pagina pubblica non mostra né nota né privacy per lui.
export const TESTI_PUBBLICI = {
  groq:       { nota: 'I limiti valgono per organizzazione e per singolo modello: ogni modello ha il suo contenitore.', privacy: 'Dichiara di non addestrare sui dati dell\'API.' },
  cloudflare: { nota: 'Quota giornaliera unica in neuron, condivisa da tutti gli usi. Oltre il tetto la richiesta fallisce, non si paga.', privacy: 'Dichiara di non usare i contenuti per addestrare e di non conservarli.' },
  ovh:        { nota: 'Senza chiave: 2 richieste al minuto per indirizzo e per modello. Con chiave: 400 al minuto per progetto e modello.', privacy: 'Dichiara che i dati non sono mai usati per addestrare.' },
  openrouter: { nota: 'Con il router gratuito il modello è scelto da OpenRouter: la qualità non è prevedibile.', privacy: 'Dipende dal modello e dall\'impostazione dell\'account: molti modelli gratuiti possono addestrare sui dati.' },
  gemini:     { nota: 'I limiti sono per progetto.', privacy: 'Nel piano gratuito i contenuti possono servire a migliorare i prodotti Google.' },
  scaleway:   { nota: 'Il credito gratuito (1 milione di token, una tantum) è una prova, non una quota.', privacy: 'Fornitore europeo.' },
  cerebras:   { nota: 'Prova a scadenza (5 dollari per 30 giorni, richiede carta), non una quota ricorrente.', privacy: 'Dichiara di non addestrare.' },
  zai:        { nota: 'Gratuito, ma i limiti non sono pubblicati. Candidato come riserva.', privacy: 'Società cinese: i dati verrebbero elaborati fuori dall\'UE.' },
  nvidia:     { nota: 'Gratuito solo per sviluppo e prova: per un servizio pubblico richiede NVIDIA AI Enterprise. Escluso.', privacy: '' },
  minimax:    { nota: 'Solo catalogo: nessun piano gratuito dichiarato.', privacy: '' },
  moonshot:   { nota: 'Solo catalogo: API a pagamento.', privacy: '' },
  sambanova:  { nota: 'Disattivato dal 3 dicembre: ora richiede un metodo di pagamento.', privacy: '' },
  mistral:    { nota: 'Il piano gratuito non include l\'API e dal 1 gennaio è a pagamento. Non è più nella catena; resta in catalogo per il piano Premium.', privacy: '' },
};

// Nomi leggibili delle pagine osservate, per email e pagina pubblica.
export const NOMI_PAGINE = { 'groq-limiti': 'Groq, limiti', 'cf-prezzi': 'Cloudflare, prezzi', 'or-limiti': 'OpenRouter, limiti', 'gemini-limiti': 'Gemini, limiti', 'ovh-gratis': 'OVHcloud, piano gratuito', 'scw-prezzi': 'Scaleway, prezzi' };
