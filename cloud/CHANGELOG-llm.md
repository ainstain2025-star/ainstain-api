# Verifica catalogo LLM

## 2026-12-26 (rispetto ai dati del 2026-12-03)
Verifica parziale: `aggiornato` resta 2026-12-03 perche' OpenRouter, SambaNova e Google Gemini non sono stati riverificati del tutto.
- Riverificati su pagine ufficiali (ver = 2026-12-26): GroqCloud, Cerebras Inference, Mistral La Plateforme, Cloudflare Workers AI, Z.ai.
- **Groq (CAMBIO LIMITI)**: la pagina ufficiale rate-limits ora riporta 10 richieste/min e 100/giorno (8.000 token/min, 200.000 token/giorno) per gpt-oss-120b, gpt-oss-20b e qwen3.8-27b; prima 30/min e 1.000/giorno. In tabella anche gpt-oss-safeguard-20b (3/min, 100/giorno). La pagina ha una sola tabella (indicata per Developer): controllare in console. Testi delle righe 2 e 27 allineati; la loro data ver non cambia perche' gli altri provider citati non sono stati riletti.
- **Cerebras (CAMBIO)**: prova ora gpt-oss-120b 5 rich./min, 30.000 token/min non in cache, 1M token/ora e/giorno; nuovo modello inkling-2-small (15 rich./min); qwen-3.8-27b 300 rich./min, 150.000 token/min non in cache, senza limite orario/giornaliero. Credito $5, 30 giorni, metodo di pagamento verificato. Prezzi: la pagina non li riporta.
- **Mistral**: riconfermato (26/12) che la modalita' Free non ha uso API (402). Righe 19 e 20 non toccate.
- **Cloudflare**: 10.000 neuron/giorno e $0.011/1.000 neuron confermati; prezzi invariati. La pagina prezzi non cita dismissioni (non smentisce quelle del 20/11).
- **Z.ai**: modelli free e prezzi invariati; limiti: non pubblicato.
- **Non verificati**: OpenRouter (pagina limits senza numeri; FAQ in copia del 5/11 conferma 50/giorno e 1.000 con 10 crediti; commissione non leggibile), SambaNova (nessun numero per modello; elenca gpt-oss-120b, MiniMax-M3.1-Flash, gemma-4-31B-it, GLM-5.3, tutti Preview, senza dire quali siano free), Gemini (pagina prezzi solo in copia del 28/10, incoerente col file su Gemini 4 Argon: $2/$10 contro $4/$20 dal 1/12; da rileggere).
- Nuovi modelli gratuiti: nessuno confermato. Ritirati: nessuno nuovo.

## 2026-12-03 (rispetto ai dati del 25/10/2026)
- Aggiornate 11 righe (id 2,4,5,7,14,18,19,20,26,27,29) e 14 provider; `aggiornato` = 2026-12-03. Altre voci invariate.
- Mistral: la pagina ufficiale "Usage and rate limits" dice che il piano Free non include uso API (402); il Centro assistenza dice il contrario. Da provare.
- SambaNova free: restano solo gpt-oss-120b e gemma-4-31B-it (via DeepSeek e Llama).
- Cloudflare: dismissioni dal 20/11/2026 (Nemotron 3 Super, DeepSeek V4 Pro/Flash, GLM 5.2 e 5.3 Flash, Kimi K2.6/K2.7-code, altri).
- Prezzi: Groq gpt-oss-120b $0.33/$0.71, qwen3.8-27b $0.80/$4; Gemini 4 Argon $4/$20 dal 1/12; Mistral Large 4 $0.70/$2.10; GLM-5.3-Flash $0.15/$0.50; HF PRO $9/mese.
- Non riverificati: AWS Bedrock, Vertex AI, Azure, Kimi (prezzi diretti), Ollama; riga 59 (Hugging Face) riporta ancora "PRO $2/mese", mentre la pagina ufficiale dice $9.
