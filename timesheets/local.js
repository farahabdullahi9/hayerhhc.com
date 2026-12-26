'use strict';
/* The timesheet form on the public website. There is no server: the form, the signatures and the PDF stay in this browser tab, and are gone when it is closed. Nothing is sent anywhere. */
{
const S = window.Sheet, K = 'hhc-', mem = {}, ready = {}, taken = new Set(), copy = o => JSON.parse(JSON.stringify(o)), hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => v.toString(16).padStart(2, '0')).join('');
const keep = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(K + k)) || mem[k] || null; if (v === null) { delete mem[k]; sessionStorage.removeItem(K + k); } else { mem[k] = v; sessionStorage.setItem(K + k, JSON.stringify(v)); } } catch { if (v === undefined) return mem[k] || null; } };
const no = (status, message) => { throw Object.assign(new Error(message), { status }); };
const buf = async u => { const r = await fetch(u); if (!r.ok) throw new Error(); return new Uint8Array(await r.arrayBuffer()); };
let kit; const parts = () => (kit ??= Promise.all(['fonts/Inter_400Regular.ttf', 'fonts/Inter_700Bold.ttf', 'fonts/GreatVibes_400Regular.ttf', 'logo.png'].map(buf)).then(([body, bold, script, logo]) => ({ body, bold, script, logo })).catch(() => { kit = null; throw new Error('The PDF could not be made. Check your connection and try again. Your work is still here.'); }));
const make = async s => { const a = await parts(); return new Blob(await window.TimesheetPdf.render(window.PDFDocument, { type: s.type, data: s.data, no: s.no, version: 1, submittedAt: s.submittedAt, local: true }, a), { type: 'application/pdf' }); };
const link = s => (ready[s.id].url ??= URL.createObjectURL(ready[s.id].blob));
window.Hayer = {
  local: true, keep, keepNow: keep,
  async api(method, path, b) {
    const [what, id, act] = path.slice(1).split('/'); if (what !== 'sheets') return {}; b = b && copy(b);
    if (!id) { const s = { id: hex(16), key: 'tab', type: b.type, data: S.empty(b.type, ''), rev: 1, version: 0, status: 'draft' }; keep('f-' + s.id, s); return copy(s); }
    const s = keep('f-' + id); if (!s) no(404, 'This timesheet is no longer open in this tab.');
    if (method === 'DELETE') { keep('f-' + id, null); if (ready[id] && ready[id].url) URL.revokeObjectURL(ready[id].url); delete ready[id]; return {}; }
    if (method === 'GET') { if (s.status === 'submitted' && !ready[id]) ready[id] = { blob: await make(s) }; return copy(s); }
    if (s.status === 'submitted') return copy(s);
    s.data = S.clean(s.type, b.data, s.data, new Date().toISOString()); s.rev++;
    if (act === 'submit') { if (S.problems(s.type, s.data, Date.now()).length) no(422, 'Some items still need to be completed'); const now = new Date(); Object.assign(s, { status: 'submitted', version: 1, submittedAt: now.toISOString(), data: S.finalData(s.type, s.data), no: `HHC-${S.local(+now).date.replace(/-/g, '')}-${hex(3).toUpperCase()}` }); ready[id] = { blob: await make(s) }; }
    keep('f-' + id, s); return act ? copy(s) : { rev: s.rev };
  },
  async myPdf(s, name) { const a = document.createElement('a'); a.href = link(s); a.download = name; document.body.append(a); a.click(); a.remove(); taken.add(s.id); },
  openPdf(s) { if (window.open(link(s), '_blank')) taken.add(s.id); else window.Hayer.toast('Your browser blocked the new tab. Use Download PDF instead.'); },
  took: s => taken.has(s.id)
};
}
