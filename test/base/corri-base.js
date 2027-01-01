// Esegue il test di base nel riquadro del browser su entrambe le chat. a = chat.js, b = chat_v2. Un giro = una formulazione.
(function () {
  const B = window.BASE, W = ms => new Promise(r => setTimeout(r, ms)), K = 'base_R';
  const S = window.BR = JSON.parse(localStorage.getItem(K) || '{}');
  const salva = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) { B.log = 'memoria ' + e; } };
  const ctx = {};
  ctx.esegui = (b, prove) => new Promise(ok => {
    const src = 'onmessage=null;for(const k of ["fetch","XMLHttpRequest","WebSocket","EventSource","importScripts","indexedDB","caches"])try{Object.defineProperty(self,k,{value:undefined})}catch(e){}\n' + b.replace(/^\s*export\s+(?:default\s+)?/gm, '').replace(/^\s*module\.exports.*$/gm, '') + '\n;postMessage({esito:[' + prove.map(p => p[0]).join(',') + ']})';
    const u = URL.createObjectURL(new Blob([src])), w = new Worker(u), fine = x => { w.terminate(); URL.revokeObjectURL(u); ok(x); };
    setTimeout(() => fine('codice bloccato'), 4000);
    w.onerror = e => fine('codice: ' + String(e.message).slice(0, 80));
    w.onmessage = e => { if (e.data && e.data.esito) fine(prove.every((p, i) => e.data.esito[i] === p[1]) || 'codice: risultati ' + JSON.stringify(e.data.esito)); };
  });
  ctx.apri = async (tipo, md) => {
    const o = window.AinstainOffice; if (!o) return 'office.js non raggiungibile';
    const lib = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'https://cdnjs.cloudflare.com/ajax/libs/' + u; e.onload = ok; e.onerror = () => no(new Error('libreria ' + u)); document.head.appendChild(e); });
    if (!window.XLSX) await lib('xlsx/0.18.5/xlsx.full.min.js'); if (!window.JSZip) await lib('jszip/3.10.1/jszip.min.js');
    if (tipo === 'xlsx') { if (!window.XLSX) return 'libreria Excel assente'; const x = o.buildXlsx(md, window.XLSX); const wb = x && x.SheetNames ? x : window.XLSX.read(await new Response(x).arrayBuffer()); const r = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }); return r.length > 3 || 'Excel con ' + r.length + ' righe'; }
    if (!window.JSZip) return 'libreria Word assente';
    const d = await o.buildDocx(md, window.JSZip), z = await window.JSZip.loadAsync(d.generateAsync ? await d.generateAsync({ type: 'arraybuffer' }) : await new Response(d).arrayBuffer()), x = await z.file('word/document.xml').async('string');
    const doc = new DOMParser().parseFromString(x, 'application/xml'); return doc.querySelector('parsererror') ? 'Word rovinato' : doc.documentElement.textContent.length > 200 || 'Word quasi vuoto';
  };
  async function riferimenti() {
    const u = (await (await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD')).json()).rates.USD, g = (await (await fetch('https://api.gold-api.com/price/XAU')).json()).price;
    ctx.usd = u; ctx.cento = 100 / u; ctx.oro = g / 31.1034768 / u;
  }
  async function chiama(ver, q) {
    const messages = [{ role: 'system', content: buildSystemPrompt() }, ...q.split(' >> ').map((c, i) => ({ role: i % 2 ? 'assistant' : 'user', content: c }))];
    const t0 = Date.now(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), 75000); let o = '', fin = {}, web = false, err = '';
    try {
      const r = await fetch('https://ainstain-api.vercel.app/api/' + (ver === 'a' ? 'chat' : 'chat_v2'), { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ messages, stream: true, ...(ver === 'b' ? { economia: true } : {}) }) });
      if (!r.ok) err = 'HTTP ' + r.status;
      for (const l of (await r.text()).split('\n')) { if (!l.startsWith('data: ')) continue; try { const j = JSON.parse(l.slice(6)); if (j.token) o += j.token; if (j.webSearchUsed) web = true; if (j.type === 'done' || j.type === 'truncated') fin = j; if (j.type === 'error') err = String(j.message).slice(0, 90); } catch {} }
    } catch (e) { err = String(e).slice(0, 80); }
    clearTimeout(tm);
    return { t: o.slice(0, 9000), ms: Date.now() - t0, w: web, s: fin.v2 ? (fin.v2.strumenti || []).join(';').slice(0, 200) : '', k: fin.type || '', m: fin.provider || '', x: err };
  }
  B.ctx = ctx; B.chiama = chiama; B.riferimenti = riferimenti;
  B.corri = async ({ giri = [0, 1, 2], solo = null, chat = ['a', 'b'], ritmo = 20000 } = {}) => {
    if (B.on) return 'gia in corso'; B.on = true; B.go = true; B.stop = ''; await riferimenti(); let giu = 0;
    fuori: for (const v of giri) for (const p of B.P) {
      if (solo && !solo.includes(p.id)) continue;
      const k = p.id + '/' + v, t0 = Date.now(); S[k] = S[k] || {};
      for (const c of chat) {
        if (!B.go) break fuori; if (S[k][c]) continue;
        let r = await chiama(c, p.v[v][0]); if (r.x || !r.t) { const x1 = r.x || 'vuota'; await W(60000); r = await chiama(c, p.v[v][0]); r.x1 = x1; } // quota finita: un secondo tentativo, segnato
        const e = await B.valuta(p.id, v, r, ctx); r.ok = e === true ? 1 : 0; if (e !== true) r.p = e;
        giu = r.x ? giu + 1 : 0; if (giu >= 4) { B.stop = 'motori finiti ' + new Date().toLocaleTimeString('it-IT'); break fuori; } // non si registra: si rifara'
        if (!r.x) { S[k][c] = r; salva(); } await W(2000);
      }
      await W(Math.max(0, ritmo - (Date.now() - t0)));
    }
    B.on = false; return B.stop || 'finito';
  };
  B.stato = () => { const o = { on: !!B.on, stop: B.stop || '' }; for (const c of ['a', 'b']) { const v = Object.entries(S).filter(([, x]) => x[c]); o[c] = { fatte: v.length, giuste: v.filter(([, x]) => x[c].ok).length, motori: v.reduce((m, [, x]) => (m[x[c].m] = (m[x[c].m] || 0) + 1, m), {}), ko: v.filter(([, x]) => !x[c].ok).map(([k, x]) => k + ' ' + x[c].p + ' [' + x[c].m + ']') }; } return o; };
})();
