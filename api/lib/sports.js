// api/lib/sports.js — dati sportivi REALI (classifiche e risultati) da ESPN, gratuiti e senza chiave.
// 2026-11-29 (voci 4.343 e 1.325): la ricerca web generica restituiva pagine vecchie ("classifica di Serie A" del 27 ottobre 2022)
// e AInstAIn diceva di non averla. Qui i dati arrivano da una fonte dedicata, con la data e l'ora della lettura.
// Se la fonte non risponde o la domanda non è chiaramente di calcio, si restituisce '' e il chiamante usa la ricerca web come prima.

const LEAGUES = [
  { slug: 'ita.1', name: 'Serie A', re: /\bserie\s*a\b|campionato\s+italiano/i,
    teams: /\b(lazio|inter|roma|milan|napoli|juve|juventus|atalanta|fiorentina|bologna|torino|genoa|cagliari|lecce|udinese|sassuolo|parma|como|monza|frosinone|venezia|verona|pisa|cremonese)\b/i },
  { slug: 'eng.1', name: 'Premier League', re: /premier\s*league/i },
  { slug: 'esp.1', name: 'La Liga', re: /\bla\s*liga\b|liga\s+spagnola/i },
  { slug: 'ger.1', name: 'Bundesliga', re: /bundesliga/i },
  { slug: 'fra.1', name: 'Ligue 1', re: /ligue\s*1/i },
];

const STAND_RE = /\b(classifica|in\s+testa|capolista|primo\s+posto|primi\s+in\s+classifica|quarto\s+posto|zona\s+(?:champions|salvezza|retrocessione)|retrocess\w*|piazzament\w*|standings?|quanti\s+punti|punti\s+in\s+classifica)\b/i;
const RESULT_RE = /\b(risultat\w*|partit[ae]|giornata|ha\s+vinto|hanno\s+vinto|ha\s+perso|hanno\s+perso|pareggi\w*|quanto\s+è\s+finit\w*|com['’]è\s+finit\w*|punteggio|calendario|prossim[ao]\s+(?:partita|turno|giornata)|derby|gioca|giocano|giocherà|sfida|score|match)\b/i;
const NOT_SPORT_RE = /\b(meteo|previsioni|temperatur\w*|ristorant\w*|hotel|alberg\w*|treno|treni|volo|voli|cinema|farmac\w*|ricett\w*|storia)\b/i;

const cache = new Map(); // url -> { t, data }
const TTL_MS = 60 * 1000;

async function getJson(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.t < TTL_MS) return hit.data;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4500);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'AInstAIn/1.0' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    cache.set(url, { t: Date.now(), data });
    return data;
  } finally { clearTimeout(timer); }
}

export function detectSports(query) {
  const q = String(query || '');
  if (!q || NOT_SPORT_RE.test(q)) return null;
  const wantStand = STAND_RE.test(q), wantRes = RESULT_RE.test(q);
  if (!wantStand && !wantRes) return null;
  let league = LEAGUES.find(l => l.re.test(q));
  if (!league) { const it = LEAGUES[0]; if (it.teams.test(q)) league = it; }
  if (!league) return null;
  return { league, stand: wantStand, results: wantRes };
}

function stat(entry, name) {
  const s = (entry.stats || []).find(x => x.name === name);
  return s && Number.isFinite(Number(s.value)) ? Number(s.value) : null;
}

export function formatStandings(json, leagueName) {
  const child = json && json.children && json.children[0];
  const entries = child && child.standings && child.standings.entries;
  if (!entries || !entries.length) return '';
  const rows = entries.map(e => ({
    rank: stat(e, 'rank'), team: (e.team && (e.team.displayName || e.team.name)) || '?', pt: stat(e, 'points'), g: stat(e, 'gamesPlayed'),
    w: stat(e, 'wins'), d: stat(e, 'ties'), l: stat(e, 'losses'), gf: stat(e, 'pointsFor'), ga: stat(e, 'pointsAgainst'), dr: stat(e, 'pointDifferential'),
  })).sort((a, b) => (a.rank || 99) - (b.rank || 99));
  const season = (json.season && json.season.displayName) || (child.name || '');
  const maxG = Math.max(...rows.map(r => r.g || 0));
  const lines = rows.map(r => (r.rank || '?') + '. ' + r.team + ' — ' + r.pt + ' pt (' + r.g + ' partite: ' + r.w + 'V ' + r.d + 'N ' + r.l + 'P, gol ' + r.gf + '-' + r.ga + ', DR ' + (r.dr > 0 ? '+' : '') + r.dr + ')');
  return 'CLASSIFICA ' + leagueName.toUpperCase() + ' ' + season.replace(/\s*(Italian Serie A|Premier League|La Liga|Bundesliga|Ligue 1)\s*$/i, '') + ' (dopo al massimo ' + maxG + ' partite giocate per squadra):\n' + lines.join('\n');
}

const itDate = (iso) => new Date(iso).toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function formatMatches(json) {
  const ev = Array.isArray(json) ? json : ((json && json.events) || []);
  if (!ev.length) return '';
  const rows = ev.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map(e => {
    const comp = e.competitions && e.competitions[0]; if (!comp) return '';
    const home = comp.competitors.find(c => c.homeAway === 'home'), away = comp.competitors.find(c => c.homeAway === 'away');
    if (!home || !away) return '';
    const st = e.status && e.status.type && e.status.type.state;
    const stato = st === 'post' ? 'finita' : st === 'in' ? 'IN CORSO' : 'da giocare';
    const score = st === 'pre' ? 'vs' : home.score + '-' + away.score;
    return '- ' + itDate(e.date) + ': ' + home.team.displayName + ' ' + score + ' ' + away.team.displayName + ' (' + stato + ')';
  }).filter(Boolean);
  return rows.length ? 'PARTITE (da 3 giorni fa a 2 giorni avanti, orario italiano):\n' + rows.join('\n') : '';
}

function ymd(d) { return d.toISOString().slice(0, 10).replace(/-/g, ''); }

// Ritorna il blocco di testo da mettere in testa ai risultati, oppure '' se non è una domanda sportiva o la fonte non risponde.
export async function sportsContext(query) {
  const d = detectSports(query);
  if (!d) return '';
  const base = 'https://site.api.espn.com/apis/';
  const now = new Date();
  try {
    const parts = [];
    if (d.stand) {
      const s = formatStandings(await getJson(base + 'v2/sports/soccer/' + d.league.slug + '/standings'), d.league.name);
      if (s) parts.push(s);
    }
    if (d.results) {
      // ESPN non accetta intervalli di date per il calcio: una richiesta per giorno (da 3 giorni fa a 2 avanti), in parallelo.
      const _next = /prossim|quando gioca|calendario|turno|giocher/i.test(String(query || ''));
      const days = (_next ? [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [-3, -2, -1, 0, 1, 2]).map(o => ymd(new Date(now.getTime() + o * 864e5)));
      const lists = await Promise.all(days.map(dd => getJson(base + 'site/v2/sports/soccer/' + d.league.slug + '/scoreboard?dates=' + dd).then(j => (j && j.events) || []).catch(() => [])));
      const seen = new Set(), evs = [];
      lists.forEach(l => l.forEach(e => { if (e && !seen.has(e.id)) { seen.add(e.id); evs.push(e); } }));
      const m = formatMatches(evs);
      if (m) parts.push(m);
    }
    if (!parts.length) return '';
    const when = now.toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return 'DATI SPORTIVI REALI (fonte: ESPN, letti il ' + when + ', ora italiana). Sono dati ufficiali e aggiornati: usali per rispondere, cita la fonte e la data di lettura, ' +
      'non aggiungere posizioni, punti o risultati che non compaiono qui e non usare a memoria dati di stagioni passate. Le partite «IN CORSO» hanno un risultato parziale.\n\n' + parts.join('\n\n');
  } catch (e) {
    console.log('[sports] fonte non raggiungibile: ' + (e && e.message));
    return '';
  }
}
