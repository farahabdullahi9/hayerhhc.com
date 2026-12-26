'use strict';
{ // The Timesheets page on hayerhhc.com talks to the timesheet system in Supabase. This device keeps only random keys: no names, no answers, no password.
const BASE = document.querySelector('meta[name=timesheets-server]').content, SESSION = 'hhc-session';
const store = (s, k, v) => { try { if (v === undefined) return JSON.parse(s.getItem(k)); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { return null; } };
let mem = null; const session = v => { if (v === undefined) return store(sessionStorage, SESSION) || mem; mem = v; store(sessionStorage, SESSION, v); }; // closing the tab signs out
const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const call = async (method, path, body, key) => { try { return await fetch(BASE + '/api' + path, { method, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'X-Hayer': '1', ...(key ? { 'X-Key': key } : {}), ...(session() ? { 'X-Session': session() } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { throw Object.assign(new Error('No connection. Check your signal and try again.'), { offline: true }); } };
window.Hayer = {
  async api(method, path, body, key) {
    const r = await call(method, path, body, key), j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 401 && path !== '/login') session(null); throw Object.assign(new Error(j.message || 'Something went wrong. Please try again.'), j, { status: r.status }); }
    if (path === '/login' && j.session) { session(j.session); delete j.session; } if (path === '/logout') session(null); return j;
  },
  keep: (k, v) => store(localStorage, 'hhc-' + k, v), keepNow: (k, v) => store(sessionStorage, 'hhc-' + k, v),
  async pdf(id, name, download) {
    const w = download ? null : window.open('', '_blank'); // opened now, because browsers block a tab opened after a wait
    try { const r = await call('GET', `/office/subs/${id}/pdf${download ? '?download=1' : ''}`); if (!r.ok) throw new Error('The PDF could not be opened. Please try again.'); const b = await r.blob(); if (w) { const u = URL.createObjectURL(b); w.location = u; setTimeout(() => URL.revokeObjectURL(u), 600000); } else save(b, name); } catch (e) { if (w) w.close(); throw e; }
  },
  async myPdf(s, name) { const r = await call('GET', `/sheets/${s.id}/pdf`, null, s.key); if (!r.ok) throw new Error('This copy is available for 30 minutes after submitting. Call the office for one: 216-290-6800.'); save(await r.blob(), name); },
  saveText: async (text, name) => save(new Blob([text], { type: 'text/csv' }), name)
};
}
