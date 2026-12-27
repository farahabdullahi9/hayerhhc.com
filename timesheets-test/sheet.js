/* The timesheet itself: form content, hours, signatures and the rules for a complete sheet.
   The server and the browser both load this file, so they always agree. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Sheet = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TZ = 'America/New_York';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Every task on Hayer's paper form, in its order and wording, plus the ones the office added.
  const GROUPS = [
    ['Personal care & hygiene', [
      ['bath', 'Bathing assistance (bed bath, tub bath, or shower)'], ['groom', 'Grooming (hair, oral, skin, nails, shaving)'],
      ['dress', 'Dressing assistance'], ['meds', 'Medication reminders'], ['hygiene', 'Other personal care / hygiene']]],
    ['Elimination', [
      ['toilet', 'Toileting, incontinence & perineal care'], ['cath', 'Catheter care & drainage bag'], ['bowel', 'Record bowel movements']]],
    ['Mobility & activity', [
      ['turn', 'Turning, positioning & dangling'], ['transfer', 'Transfers & ambulation'], ['walk', 'Mobility / walking assistance'],
      ['rom', 'Range-of-motion exercises'], ['equip', 'Equipment care']]],
    ['Household tasks', [
      ['bed', 'Make bed'], ['linen', 'Change linen'], ['house', 'Light housekeeping'], ['laundry', 'Laundry']]],
    ['Nutrition', [
      ['meal', 'Meal setup'], ['cook', 'Meal preparation'], ['feed', 'Assistance with feeding']]],
    ['Companionship & other', [['company', 'Companionship'], ['other', 'Other']]]
  ];
  const TASK_IDS = GROUPS.flatMap(g => g[1].map(t => t[0]));
  const TASK_NAME = Object.fromEntries(GROUPS.flatMap(g => g[1]));
  const CONCERNS = ['Fall or injury', 'Hospitalization', 'Change in condition', 'Medication concern',
    'Schedule change or cancellation', 'Safety or home concern', 'Other'];
  const NOTICES = [
    'Please notify the office at 216-290-6800 of any changes, including hospitalizations, falls, schedule changes, or cancellations.',
    'Submit one separate timesheet for each client.',
    'Timesheets are due every Monday by 12:00 PM (noon), without exception.',
    'Note: Supervisor approval confirms the hours worked. Unauthorized hours or shifts will not be paid. Contact the office with any questions or concerns.'];
  const STATEMENT = 'By signing this form, you acknowledge that all marked services have been rendered.';
  const MAX = { notes: 1500, comments: 600, break: 720, concern: 1000, name: 80, other: 160, shifts: 4, points: 6000, week: 1200 };
  // A weekly timesheet always prints on one page, so its notes and concerns share one allowance.
  const said = data => (data.comments || '').trim(); // additional comments about the whole timesheet
  // The same note on several days prints once, so it counts once.
  const weekText = data => { const days = data.days.filter(d => d.on); return [...new Set(days.map(d => d.notes.trim()))].reduce((n, t) => n + t.length, 0) + days.reduce((n, d) => n + d.concernText.trim().length, said(data).length); };

  // ---- dates ----
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const weekday = d => new Date(d + 'T00:00:00Z').getUTCDay();
  const weekOf = d => addDays(d, -weekday(d));
  const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T00:00:00Z')) && addDays(d, 0) === d;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const local = ms => { const p = {}; parts.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; }); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
  // Real moment of an Ohio wall-clock time, so overnight shifts are right when the clocks change.
  const moment = (date, time) => {
    const want = Date.parse(`${date}T${time}:00Z`);
    let ms = want;
    for (let i = 0; i < 2; i++) { const l = local(ms); ms += want - Date.parse(`${l.date}T${l.time}:00Z`); }
    return ms;
  };
  const fmtDate = (d, o) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC', month: 'short', day: 'numeric' }, o));
  const fmtUS = d => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;
  const fmtTime = t => { if (!t) return ''; const h = +t.slice(0, 2); return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? 'AM' : 'PM'}`; };
  const fmtStamp = iso => new Date(iso).toLocaleString('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';

  // ---- sheet ----
  // A daily sheet has one service day. A weekly sheet has seven, and `on` marks the days worked.
  const emptyDay = on => ({ on, shifts: [{ in: '', out: '', next: false }], tasks: [], other: '', notes: '', concerns: [], concernText: '', cgSig: null, clSig: null });
  const empty = (type, start) => ({ caregiver: '', client: '', start: start || '', end: type === 'weekly' && start ? addDays(start, 6) : '', comments: '', cgSig: null, clSig: null, days: type === 'weekly' ? DAYS.map(() => emptyDay(false)) : [emptyDay(true)] });
  const dateOf = (type, data, i) => (!data.start ? '' : type === 'weekly' ? addDays(data.start, i) : data.start);
  // How many days the chosen week covers (1 to 7), and the name of each day in it.
  const slots = (type, data) => (type === 'daily' ? 1 : !data.start || !data.end ? 0 : Math.max(0, Math.min(7, Math.round((Date.parse(data.end) - Date.parse(data.start)) / 864e5) + 1)));
  const slotName = (type, data, i) => { const d = dateOf(type, data, i); return d ? dayName(d) : DAYS[i]; };
  const dayName = d => (d ? DAYS[weekday(d)] : '');
  const span = (date, s) => {
    if (!date || date < '2000' || date > '2100' || !s.in || !s.out || (!s.next && s.out <= s.in) || (s.next && s.out > s.in)) return null;
    return [moment(date, s.in), moment(s.next ? addDays(date, 1) : date, s.out), ...(s.brk ? [s.brk] : [])]; // the third number is the unpaid break, in minutes
  };
  const paid = x => Math.max(0, Math.round((x[1] - x[0]) / 60000) - (x[2] || 0));
  const shiftMin = (date, s) => { const x = span(date, s); return x ? paid(x) : 0; };
  const dayBreak = d => d.shifts.reduce((n, s) => n + (s.brk || 0), 0);
  const dayMin = (type, data, i) => data.days[i].shifts.reduce((n, s) => n + shiftMin(dateOf(type, data, i), s), 0);
  const worked = data => data.days.flatMap((d, i) => (d.on ? [i] : []));
  const totalMin = (type, data) => worked(data).reduce((n, i) => n + dayMin(type, data, i), 0);
  const dur = m => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  const dec = m => (m / 60).toFixed(2);
  const totalText = m => dur(m);
  // One day of a several-day form, as its own Daily Timesheet. The signatures stay valid: they cover the day itself, not the form it was typed on.
  const oneDay = (data, i) => ({ ...empty('daily', addDays(data.start, i)), caregiver: data.caregiver, client: data.client, comments: data.comments || '', cgSig: data.cgSig, clSig: data.clSig, days: [data.days[i]] });
  // What goes in the notes box. Days with the same note share one line.
  const noteLines = (type, data) => { const one = v => v.trim().replace(/\s+/g, ' '), out = [], on = worked(data);
    on.forEach(i => { const d = data.days[i], n = type === 'daily' ? 'Notes' : slotName(type, data, i), t = [type === 'weekly' && d.tasks.includes('other') ? 'Other task: ' + one(d.other) + '.' : '', one(d.notes)].filter(Boolean).join(' '), same = t && out.find(x => x.t === t && !x.c); if (same) same.n.push(n); else if (t) out.push({ n: [n], t }); if (d.concerns.length) out.push({ n: [type === 'daily' ? '' : n].filter(Boolean), t: `CONCERN REPORTED. ${d.concerns.join(', ')}: ${one(d.concernText)}`, c: true }); });
    if (said(data)) out.push({ n: ['Additional comments'], t: one(said(data)) }); return out.map(x => ({ ...x, n: x.n.length > 1 && x.n.length === on.length ? 'All days' : x.n.length > 2 ? x.n.map(v => v.slice(0, 3)).join(', ') : x.n.join(', ') })); };
  // When this person signed: one time, or the first and last if they signed for more days later.
  const signedAt = (data, f) => { const l = worked(data).map(i => data.days[i][f]).filter(Boolean).map(x => x.at).filter(Boolean).sort(), a = l[0] || (data[f] && data[f].at), z = l[l.length - 1] || a; return !a ? '' : fmtStamp(a) === fmtStamp(z) ? fmtStamp(a) : local(Date.parse(a)).date === local(Date.parse(z)).date ? `${fmtStamp(a).replace(' ET', '')} to ${fmtTime(local(Date.parse(z)).time)} ET` : `${fmtStamp(a)} to ${fmtStamp(z)}`; };
  const spans = (type, data) => worked(data).flatMap(i => data.days[i].shifts.map(s => span(dateOf(type, data, i), s)).filter(Boolean));
  const overlap = (a, b) => a.some(x => b.some(y => x[0] < y[1] && y[0] < x[1]));
  const datesText = (type, data) => (!data.start ? '' : type === 'daily' || !data.end ? fmtUS(data.start) : `${fmtUS(data.start)} to ${fmtUS(data.end)}`);
  const shiftText = s => `${fmtTime(s.in)} to ${fmtTime(s.out)}${s.next ? ' (next day)' : ''}${s.brk ? `, ${s.brk} min break` : ''}`;

  // Fingerprint of what a signature covers. If any of it changes, that signature no longer counts.
  const fp = s => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) ^ (b >>> 13); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); };
  const dayKey = (type, data, i) => { const d = data.days[i]; return fp(JSON.stringify([data.caregiver.trim(), data.client.trim(), dateOf(type, data, i), d.shifts.map(s => [s.in, s.out, !!s.next, ...(s.brk ? [s.brk] : [])]), TASK_IDS.filter(t => d.tasks.includes(t)), d.other.trim(), d.notes.trim(), CONCERNS.filter(c => d.concerns.includes(c)), d.concernText.trim(), ...(said(data) ? [said(data)] : [])])); };
  // Each person draws a signature once per timesheet. It is kept once and never copied onto the days. Every service day
  // carries that person's own electronic signature: who, when, and the fingerprint of exactly what they signed for.
  const dropStale = (type, data) => { let n = 0; for (const [f, name] of [['cgSig', data.caregiver], ['clSig', data.client]]) { if (data[f] && nameKey(data[f].who || '') !== nameKey(name)) { data[f] = null; n++; }
    data.days.forEach((d, i) => { if (d[f] && (!data[f] || d[f].h !== dayKey(type, data, i))) { d[f] = null; n++; } }); } return n; };
  // Nobody can sign for work that has not finished.
  const ended = (type, data, i, nowMs) => data.days[i].shifts.every(s => { const x = span(dateOf(type, data, i), s); return x && x[1] <= nowMs + 60000; });
  // Signed more than three business days (Monday to Friday) after the service day?
  const late = (date, signedMs) => { let n = 0; for (let d = addDays(date, 1), end = local(signedMs).date; d <= end && n < 9; d = addDays(d, 1)) if (weekday(d) % 6) n++; return n > 3; };

  // ---- never trust what arrives: keep only known fields in known shapes ----
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n) : '');
  const time = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
  const cleanSig = (raw, prev, role, name, iso) => {
    if (!raw || typeof raw !== 'object' || (raw.typed !== true && !Array.isArray(raw.s))) return null;
    const s = { role, by: name.trim(), who: name.trim(), s: null }; if (nameKey(raw.who || '') !== nameKey(name)) return null; // drawn under another name
    if (role === 'client' && raw.role === 'representative') { s.role = 'representative'; s.by = str(raw.by, MAX.name).trim(); }
    if (!s.by) return null;
    if (raw.typed === true) { s.typed = true; s.at = prev && prev.at && prev.typed && prev.role === s.role && prev.by === s.by ? prev.at : iso; return s; } // the person typed their name as their signature
    s.s = raw.s.slice(0, 200).filter(Array.isArray).map(l => l.slice(0, 2 * MAX.points).map(v => Math.max(0, Math.min(1000, Math.round(+v) || 0)))).filter(l => l.length >= 4 && l.length % 2 === 0);
    const n = s.s.reduce((a, l) => a + l.length / 2, 0);
    if (n < 8 || n > MAX.points) return null;
    const same = prev && prev.at && !prev.typed && JSON.stringify([prev.role, prev.by, prev.s]) === JSON.stringify([s.role, s.by, s.s]);
    s.at = same ? prev.at : iso;
    return s;
  };
  
  // The part of the pad that was used, so a signature prints at a good size however large the pad was: [x, y, width, height].
  const inkBox = lines => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; lines.forEach(l => { for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]); c = Math.max(c, l[i]); b = Math.min(b, l[i + 1]); d = Math.max(d, l[i + 1]); } }); const w = Math.max(420, c - a + 40), h = Math.max(150, d - b + 40); return [(a + c - w) / 2, (b + d - h) / 2, w, h]; };
  // One smooth path for the screen, the pad and the PDF, so a signature looks the same everywhere and stays sharp at any size.
  const inkPath = lines => lines.map(l => { let d = `M${l[0]} ${l[1]}`; const n = l.length; if (n < 6) return d + `L${l[n - 2]} ${l[n - 1]}`; for (let i = 2; i < n - 2; i += 2) d += `Q${l[i]} ${l[i + 1]} ${(l[i] + l[i + 2]) / 2} ${(l[i + 1] + l[i + 3]) / 2}`; return d + `L${l[n - 2]} ${l[n - 1]}`; }).join('');
  const clean = (type, raw, prev, iso) => {
    raw = raw && typeof raw === 'object' ? raw : {}; prev = prev || empty(type);
    const day = v => (isDate(str(v, 10)) ? v : ''), start = day(raw.start), end = type === 'weekly' ? day(raw.end) : '', caregiver = str(raw.caregiver, MAX.name), client = str(raw.client, MAX.name), n = slots(type, { start, end });
    const has = (a, all) => all.filter(x => Array.isArray(a) && a.includes(x));
    const data = { caregiver, client, start, end, comments: str(raw.comments, MAX.comments), cgSig: null, clSig: null,
      days: prev.days.map((p, i) => {
        const r = (Array.isArray(raw.days) && raw.days[i]) || {}, sh = (Array.isArray(r.shifts) ? r.shifts : []).slice(0, MAX.shifts).map(s => ({ in: time(s && s.in), out: time(s && s.out), next: !!(s && s.next === true), ...(s && s.brk > 0 && Number.isFinite(+s.brk) ? { brk: Math.max(1, Math.min(MAX.break, Math.round(+s.brk))) } : {}) }));
        const tasks = has(r.tasks, TASK_IDS);
        return { on: type === 'daily' || (r.on === true && i < n), shifts: sh.length ? sh : emptyDay().shifts, tasks, other: tasks.includes('other') ? str(r.other, MAX.other) : '', notes: str(r.notes, MAX.notes),
          concerns: has(r.concerns, CONCERNS), concernText: str(r.concernText, MAX.concern), cgSig: null, clSig: null };
      }) };
    for (const [f, role, name] of [['cgSig', 'caregiver', caregiver], ['clSig', 'client', client]]) {
      const top = data[f] = cleanSig(raw[f], prev[f], role, name, iso), kept = top && prev[f] && prev[f].at === top.at;
      data.days.forEach((d, i) => { const r = Array.isArray(raw.days) && raw.days[i] && raw.days[i][f], p = prev.days[i][f]; if (!top || !d.on || !r || !ended(type, data, i, Date.parse(iso))) return; d[f] = kept && p && p.h === r.h ? p : { h: str(r.h, 20), role: top.role, by: top.by, at: iso }; });
    }
    dropStale(type, data);
    return data;
  };
  // ---- office corrections ----
  // A correction never touches a signature. Each day keeps the two originals, and a day whose contents no longer match them is "altered".
  const altered = (type, data, i) => { const s = data.days[i].cgSig; return !!(data.days[i].on && s && s.h && s.h !== dayKey(type, data, i)); };
  // Signatures come only from the filed versions in `from`, matched by fingerprint, never from what the browser sent.
  const officeFix = (type, raw, from, iso) => {
    const data = clean(type, raw, from[0], iso), used = new Set(), days = from.flatMap(d => d.days).filter(d => d.on && d.cgSig && d.clSig);
    data.cgSig = from[0].cgSig; data.clSig = from[0].clSig;
    data.days.forEach((d, i) => { d.cgSig = d.clSig = null; const r = raw && Array.isArray(raw.days) && raw.days[i], h = r && r.cgSig && r.cgSig.h, p = d.on && h && !used.has(h) && days.find(x => x.cgSig.h === h); if (p) { used.add(h); d.cgSig = p.cgSig; d.clSig = p.clSig; } });
    return finalData(type, data);
  };
  // ---- timesheets the office types in ----
  // Nobody signs for someone else: anything that looks like a signature is thrown away, and the record says who entered it.
  const officeEntry = (type, raw, iso) => { const d = clean(type, { ...(raw && typeof raw === 'object' ? raw : {}), cgSig: null, clSig: null }, null, iso); return finalData(type, d); };
  const officeProblems = (type, data, nowMs) => problems(type, data, nowMs).filter(p => !/Sig$/.test(p.field)).map(p => ({ ...p, msg: p.msg.replace('Sign and submit after it ends', 'Save it after it ends') }));
  // Is this client already on file for any of these service dates? The same caregiver is a duplicate. Another caregiver may be a real second visit.
  const clash = (list, data, type) => { const days = worked(data).map(i => dateOf(type, data, i)), hits = list.filter(r => r.status !== 'replaced' && r.days.some(d => days.includes(d))).map(r => ({ ...r, same: r.days.filter(d => days.includes(d)) })); return { twin: hits.find(r => nameKey(r.caregiver) === nameKey(data.caregiver)), other: hits.find(r => nameKey(r.caregiver) !== nameKey(data.caregiver)) }; };
  const clashText = (r, twin) => `${twin ? 'Not saved: this client already has' : 'This client already has'} a ${r.type === 'weekly' ? 'Weekly' : 'Daily'} Timesheet from ${r.caregiver} for ${r.same.map(fmtUS).join(', ')}.${twin ? ' To change it or add hours, open it and choose “Correct this timesheet”.' : ''}`;
  // Plain-language list of what a correction changed.
  const changes = (type, a, b) => {
    const out = [], nm = (D, i) => `${dayName(dateOf(type, D, i))} ${fmtUS(dateOf(type, D, i))}`, sid = (D, i) => (D.days[i].cgSig ? D.days[i].cgSig.h : dateOf(type, D, i)), times = d => d.shifts.map(shiftText).join(', '), names = l => l.map(t => TASK_NAME[t]).join('; ');
    for (const [k, n] of [['caregiver', 'Caregiver name'], ['client', 'Client name']]) if (a[k].trim() !== b[k].trim()) out.push(`${n}: ${a[k].trim()} changed to ${b[k].trim()}`);
    if (datesText(type, a) !== datesText(type, b)) out.push(`Dates: ${datesText(type, a)} changed to ${datesText(type, b)}`);
    if (said(a) !== said(b)) out.push('Additional comments changed');
    const pair = worked(b).map(j => [worked(a).find(i => sid(a, i) === sid(b, j)), j]);
    worked(a).filter(i => !pair.some(p => p[0] === i)).forEach(i => out.push(`${nm(a, i)}: day removed (${times(a.days[i])})`));
    pair.forEach(([i, j]) => {
      const y = b.days[j], add = m => out.push(`${nm(b, j)}: ${m}`); if (i === undefined) return add(y.cgSig ? 'day put back' : `day added (${times(y)})`); const x = a.days[i];
      if (i !== j) add(`moved from ${nm(a, i)}`);
      if (times(x) !== times(y)) add(`${times(x)} changed to ${times(y)}`);
      const plus = y.tasks.filter(t => !x.tasks.includes(t)), minus = x.tasks.filter(t => !y.tasks.includes(t)); if (plus.length) add(`task added: ${names(plus)}`); if (minus.length) add(`task removed: ${names(minus)}`);
      if (x.other.trim() !== y.other.trim()) add('“Other” task description changed'); if (x.notes.trim() !== y.notes.trim()) add('notes changed');
      if (JSON.stringify([x.concerns, x.concernText.trim()]) !== JSON.stringify([y.concerns, y.concernText.trim()])) add('concern changed');
    });
    return out;
  };
  // What is filed: only the days worked count.
  const finalData = (type, data) => { const x = JSON.parse(JSON.stringify(data)); x.days = x.days.map(d => (d.on ? d : emptyDay(false))); return x; };

  // ---- what still needs to be completed ----
  const dayProblems = (type, data, i, nowMs) => {
    const d = data.days[i], date = dateOf(type, data, i), out = [], add = (field, msg) => out.push({ day: i, field, msg }), good = [];
    d.shifts.forEach((s, k) => {
      const n = d.shifts.length > 1 ? ` for shift ${k + 1}` : '';
      if (!s.in) add(`in${k}`, `Enter the Clock-In Time${n}`);
      if (!s.out) add(`out${k}`, `Enter the Clock-Out Time${n}`);
      if (!s.in || !s.out) return;
      if (!s.next && s.out <= s.in) return add(`out${k}`, `Clock-Out Time must be later than Clock-In Time${n}. If the shift ended the next day, check “Ended the next day”`);
      if (s.next && s.out > s.in) return add(`out${k}`, `This shift is longer than 24 hours${n}. Check the times`);
      const x = span(date, s); if (!x) return;
      if ((s.brk || 0) >= Math.round((x[1] - x[0]) / 60000)) add(`brk${k}`, `Break Time must be shorter than the shift${n}`);
      if (x[1] > nowMs + 60000) add(`out${k}`, `This shift has not ended yet${n}. Sign and submit after it ends, or untick this day`);
      if (overlap([x], good)) add(`in${k}`, `Shift ${k + 1} overlaps another shift`);
      good.push(x);
    });
    if (!d.tasks.length) add('tasks', 'Select at least one task');
    if (d.tasks.includes('other') && !d.other.trim()) add('other', 'Describe the “Other” task');
    if (d.concerns.length && !d.concernText.trim()) add('ctext', 'Describe the concern you marked');
    if (data.cgSig && !d.cgSig) add('cgSig', 'The HHA / Caregiver has not signed for this day');
    if (data.clSig && !d.clSig) add('clSig', 'The client has not signed for this day');
    return out;
  };
  const headProblems = (type, data, nowMs) => {
    const out = [], add = (field, msg) => out.push({ day: null, field, msg });
    if (!data.caregiver.trim()) add('caregiver', 'Enter the HHA / Caregiver name');
    if (!data.client.trim()) add('client', 'Enter the client name');
    if (type === 'daily') { if (!data.start) add('date', 'Choose the service day worked'); }
    else {
      if (!data.start) add('date', 'Select the week start date');
      if (!data.end) add('end', 'Select the week end date');
      else if (data.start && data.end < data.start) add('end', 'The week end date must be after the start date');
      else if (data.start && data.end > addDays(data.start, 6)) add('end', 'A weekly timesheet covers up to 7 days. Check the end date');
    }
    if (data.start && (data.start < '2000-01-01' || data.start > '2099-12-31')) add('date', 'Check the year');
    if (type === 'weekly' && !worked(data).length) add('days', 'Add at least one service day');
    if (type === 'weekly' && weekText(data) > MAX.week && !worked(data).some(i => data.days[i].notes.length + data.days[i].concernText.length > said(data).length)) add('comments', `Shorten the additional comments. The week has ${weekText(data)} characters and one page holds ${MAX.week}`);
    else if (type === 'weekly' && weekText(data) > MAX.week && worked(data).length) { const i = worked(data).sort((a, b) => data.days[b].notes.length + data.days[b].concernText.length - data.days[a].notes.length - data.days[a].concernText.length)[0]; out.push({ day: i, field: data.days[i].notes.length >= data.days[i].concernText.length ? 'notes' : 'ctext', msg: `Shorten the notes. The week has ${weekText(data)} characters and one page holds ${MAX.week}. Call the office with anything longer` }); }
    return out;
  };
  const problems = (type, data, nowMs) => headProblems(type, data, nowMs).concat(worked(data).flatMap(i => dayProblems(type, data, i, nowMs)), data.cgSig ? [] : [{ day: null, field: 'cgSig', msg: 'HHA / Caregiver signature is missing' }], data.clSig ? [] : [{ day: null, field: 'clSig', msg: 'Client signature is missing' }]);
  const hasConcern = data => worked(data).some(i => data.days[i].concerns.length > 0);

  // ---- names, folders and lists (the office side) ----
  const nameKey = v => String(v).normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  const lev = (a, b) => { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, r[j] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); r = n; } return r[b.length]; };
  // Names that could be one person typed two ways. These are only ever flagged, never joined automatically.
  const similar = (a, b) => {
    const t = v => nameKey(v).normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '), x = t(a), y = t(b), j = v => v.join(' ');
    if (nameKey(a) === nameKey(b)) return false;
    if (j([...x].sort()) === j([...y].sort()) || (j(x).length > 5 && lev(j(x), j(y)) <= 2)) return true;
    const f = x[0], g = y[0]; return x[x.length - 1] === y[y.length - 1] && x.length > 1 && y.length > 1 && (f.startsWith(g) || g.startsWith(f) || (f.length > 3 && lev(f, g) <= 2));
  };
  // Can this be a person's name? "Unknown", "N/A" or a first name alone cannot be matched to a client.
  const fullName = v => { const t = nameKey(v).split(' ').filter(w => /\p{L}/u.test(w) && !/^(mr|mrs|ms|miss|dr|the|my)\.?$/.test(w)); return t.length >= 2 && !t.every(w => /^(unknown|client|clients|patient|name|na|n\/a|none|no|not|sure|same|self|full|first|last)$/.test(w)); };
  // Marks current timesheets where one caregiver has the same hours twice.
  const flagOverlaps = list => { const by = new Map(); list.filter(r => r.status !== 'replaced').forEach(r => { const k = nameKey(r.caregiver); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
    by.forEach(l => { l.sort((a, b) => (a.start < b.start ? -1 : 1)); l.forEach((a, i) => { for (let j = i + 1; j < l.length && l[j].start <= addDays(a.end, 1); j++) if (overlap(a.spans, l[j].spans)) a.overlap = l[j].overlap = true; }); }); return list; };
  const kind = rec => (rec.type === 'weekly' ? 'Weekly' : 'Daily');
  const summary = rec => ({ type: rec.type, no: rec.no, version: rec.version, submittedAt: rec.submittedAt, caregiver: rec.data.caregiver.trim(), client: rec.data.client.trim(), start: rec.data.start, end: rec.data.end || rec.data.start,
    dates: datesText(rec.type, rec.data), days: worked(rec.data).map(i => dateOf(rec.type, rec.data, i)), minutes: totalMin(rec.type, rec.data), concern: hasConcern(rec.data), corrected: !!rec.office, entered: !!rec.entered, overlap: false, spans: spans(rec.type, rec.data) });
  // A row for the office lists. Daily rows carry their first Time In and last Time Out, worked out from the filed record.
  const listed = r => ({ ...r, in: r.type === 'daily' && r.spans.length ? local(Math.min(...r.spans.map(x => x[0]))).time : '', out: r.type === 'daily' && r.spans.length ? local(Math.max(...r.spans.map(x => x[1]))).time : '', shifts: r.spans.length, spans: undefined });
  // Expected: every caregiver and client pair the office assigned, or that had a timesheet in the four weeks before. Due Monday at noon after the week ends.
  // Someone the office marked Inactive is not expected to have timesheets for a week that ends on or after that day. Earlier weeks stay as they were.
  const idle = (x, last) => !!x.inactiveAt && local(Date.parse(x.inactiveAt)).date <= last;
  const tracker = (week, list, people, clients, nowMs) => {
    const end = addDays(week, 6), from = addDays(week, -28), due = moment(addDays(week, 8), '12:00'), rows = [];
    people.forEach(c => { const mine = list.filter(r => r.status !== 'replaced' && nameKey(r.caregiver) === nameKey(c.name)), near = mine.filter(r => r.days.some(d => d >= from && d <= end));
      new Set([...(c.clients || []), ...near.map(r => r.clientId)]).forEach(id => { const cl = clients.find(f => f.id === id); if (!cl) return; const sheets = mine.filter(r => r.clientId === id && r.days.some(d => d >= week && d <= end)); if (!sheets.length && (idle(c, end) || idle(cl, end))) return;
        rows.push({ caregiver: c.name, caregiverId: c.id, client: cl.name, clientId: id, sheets, state: sheets.length ? (sheets.some(r => r.status === 'returned') ? 'returned' : 'in') : nowMs >= due ? 'missing' : 'waiting' }); }); });
    return rows;
  };
  // ---- payroll: two Sunday to Saturday weeks ----
  const PAY0 = '2026-12-06', payStart = d => addDays(PAY0, Math.floor(Math.round((Date.parse(d) - Date.parse(PAY0)) / 864e5) / 14) * 14), isPay = d => isDate(d) && d >= '2000-01-15' && d < '2099-01-01' && payStart(d) === d;
  const hm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  // Typed hours to minutes: 20:30 or 20.5. Empty means "use the timesheets". Anything else, or more hours than a week has, is not accepted.
  const typedHours = v => { v = String(v).trim(); if (!v) return null; const a = /^(\d{1,3}):([0-5]\d)$/.exec(v), m = a ? +a[1] * 60 + +a[2] : /^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(v) ? Math.round(+v * 60) : NaN; return m <= 168 * 60 ? m : NaN; };
  // The period to work on: the one after the last finished payroll, or the last one that has ended when there is no history yet.
  const payOpen = (done, nowMs) => (done.length ? addDays([...done].sort().pop(), 14) : addDays(payStart(local(nowMs).date), -14));
  // Only approved timesheets count, each once, on the service date the shift began. If one caregiver has the same hours on two timesheets, those hours count once.
  const payroll = (start, list, people, draft, nowMs, gone = new Set()) => {
    const by = new Map(), wk = [start, addDays(start, 7)], end = addDays(start, 13), day = x => local(x[0]).date, rows0 = (draft && draft.rows) || {};
    list.filter(r => r.status !== 'replaced' && r.start <= end && r.end >= start).forEach(r => { const k = nameKey(r.caregiver); by.set(k, [...(by.get(k) || []), r]); });
    const all = people.map(c => {
      const mine = by.get(nameKey(c.name)) || [], d = rows0[c.id] || {}, weeks = wk.map((w, n) => {
        const last = addDays(w, 6), inW = r => r.spans.filter(x => day(x) >= w && day(x) <= last), sheets = mine.filter(r => inW(r).length), ok = sheets.filter(r => r.status === 'approved'), wait = sheets.filter(r => r.status !== 'approved');
        const typed = d['w' + (n + 1)] || null;
        return { auto: 0, minutes: 0, typed, approved: ok.length, pending: wait.length, waiting: wait.reduce((m, r) => m + inW(r).reduce((q, x) => q + paid(x), 0), 0), missing: !sheets.length && !typed && !idle(c, last) && nowMs >= moment(addDays(w, 8), '12:00'), none: !sheets.length };
      });
      let till = 0, same = 0; mine.filter(r => r.status === 'approved').flatMap(r => r.spans).sort((a, b) => a[0] - b[0]).forEach(x => { const from = Math.max(till, x[0]), n = Math.floor(Math.round((Date.parse(day(x)) - Date.parse(start)) / 864e5) / 7), m = Math.max(0, Math.round((x[1] - from) / 60000) - (x[2] || 0)); if (from > x[0]) same += Math.round((Math.min(from, x[1]) - x[0]) / 60000); till = Math.max(till, x[1]); if (n === 0 || n === 1) weeks[n].auto += m; });
      weeks.forEach(w => { w.minutes = w.typed ? w.typed.minutes : w.auto; });
      const like = people.find(p => p.id !== c.id && similar(p.name, c.name));
      return { id: c.id, name: c.name, inactive: !!c.inactiveAt, away: !!c.inactiveAt && d.off === undefined && !d.notes && weeks.every((w, n) => w.none && !w.typed && idle(c, addDays(wk[n], 6))), weeks, total: weeks[0].minutes + weeks[1].minutes, notes: d.notes || '', same, like: like ? like.name : '', sheets: mine.filter(r => r.status === 'approved').map(r => r.no) };
    }).filter(r => !r.away); // an inactive caregiver stays on the payroll while there are hours, notes or a week from before
    // A name the office took off stays off, also in later periods, until that caregiver has a timesheet or typed hours again.
    const off = r => { const d = rows0[r.id] || {}; return d.off !== undefined ? d.off : gone.has(r.id) && r.weeks.every(w => w.none && !w.typed); }, rows = all.filter(r => !off(r)), removed = all.filter(off).map(r => ({ id: r.id, name: r.name, minutes: r.total })), names = new Set(rows.map(r => nameKey(r.name)));
    const tot = f => rows.reduce((n, r) => n + f(r), 0), live2 = [...by.values()].flat().filter(r => names.has(nameKey(r.caregiver)) && r.spans.some(x => day(x) >= start && day(x) <= end));
    return { start, end, mid: wk[1], rows, removed, week1: tot(r => r.weeks[0].minutes), week2: tot(r => r.weeks[1].minutes), total: tot(r => r.total), approved: live2.filter(r => r.status === 'approved').length, pending: live2.filter(r => r.status !== 'approved').map(r => r.id), missing: tot(r => r.weeks.filter(w => w.missing).length), over: nowMs >= moment(addDays(end, 1), '00:00') };
  };
  // Hours that changed on the timesheets after a payroll was saved. The saved payroll never changes, so the office has to settle these by hand.
  const payLate = (done, list, people, seen, nowMs) => done.flatMap(h => { const now2 = payroll(h.start, list, people, null, nowMs), was = new Map(h.rows.map(r => [r.id, r])); return now2.rows.flatMap(r => { const o = was.get(r.id), a = o ? o.weeks[0].auto + o.weeks[1].auto : 0, b = r.weeks[0].auto + r.weeks[1].auto, key = `${h.start}|${r.id}|${b}`; return a === b || seen.includes(key) ? [] : [{ key, start: h.start, end: h.end, name: r.name, was: a, now: b }]; }); });
  // Who is off the payroll before the period that begins on `start`: finished payrolls and open drafts, oldest first.
  const payGone = (start, done, open) => { const out = new Set(), l = [...done.map(h => [h.start, h.rows.map(r => r.id), (h.removed || []).map(r => r.id)]), ...open.map(([s2, d]) => [s2, Object.keys(d.rows || {}).filter(k => d.rows[k].off === false), Object.keys(d.rows || {}).filter(k => d.rows[k].off)])].filter(x => x[0] < start).sort((a, b) => (a[0] < b[0] ? -1 : 1)); l.forEach(([, on, off]) => { on.forEach(k => out.delete(k)); off.forEach(k => out.add(k)); }); return out; };
  // One change to the open payroll. Returns the new draft, or a message saying what is wrong.
  const payEdit = (draft, b, people, by, iso) => {
    const d = { rows: {}, seen: [], ...JSON.parse(JSON.stringify(draft || {})) }; if (b.seen !== undefined) { if (!/^[\w|-]{1,80}$/.test(b.seen)) return 'Not found'; if (!d.seen.includes(b.seen)) d.seen.push(b.seen); return d; }
    if (!people.some(c => c.id === b.id)) return 'Caregiver not found'; if (typeof b.off === 'boolean') { d.rows[b.id] = { off: b.off }; return d; } const r = d.rows[b.id] = d.rows[b.id] || {};
    for (const k of ['w1', 'w2']) if (b[k] !== undefined) { if (b[k] === null) delete r[k]; else if (Number.isInteger(b[k]) && b[k] >= 0 && b[k] <= 168 * 60) r[k] = { minutes: b[k], by, at: iso }; else return 'Enter hours like 20:30 or 20.5'; }
    if (b.notes !== undefined) r.notes = str(b.notes, 500); return d;
  };
  const payBrief = h => ({ start: h.start, end: h.end, total: h.total, people: h.rows.filter(r => r.total).length, by: h.by, at: h.at });
  // The PDF of a timesheet the office corrected is always the original one, exactly as signed. The corrected hours stay in the portal and payroll.
  // When corrected entries are shown on screen as a page, the signature places are empty, because nobody signed those entries.
  const unsigned = data => { const d = JSON.parse(JSON.stringify(data)); for (const x of [d, ...d.days]) { delete x.cgSig; delete x.clSig; } return d; };
  const subject = rec => `Hayer Home Healthcare – ${kind(rec)} Timesheet – ${rec.data.client.trim()} – ${rec.data.caregiver.trim()} – ${datesText(rec.type, rec.data)}`;
  const fileName = rec => { const c = v => v.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim(); const us = d => `${d.slice(5, 7)}-${d.slice(8)}-${d.slice(0, 4)}`; if (rec.type === 'weekly') return `${c(rec.data.caregiver)} – Week ${us(rec.data.start)} to ${us(rec.data.end)}.pdf`; return `${c(rec.data.client)} – ${c(rec.data.caregiver)} – ${kind(rec)} – ${us(rec.data.start)}.pdf`; };
  const emailText = rec => {
    const { type, data } = rec, con = worked(data).filter(i => data.days[i].concerns.length), nm = i => `${slotName(type, data, i)} ${fmtUS(dateOf(type, data, i))}`;
    return [...(rec.entered ? [`ENTERED BY THE OFFICE: ${rec.entered.by}, ${fmtStamp(rec.entered.at)}`, `Reason: ${rec.entered.reason}`, 'Not signed electronically by the caregiver or the client.', ''] : []), ...(con.length ? ['CONCERN REPORTED:', ...con.map(i => `${nm(i)}: ${data.days[i].concerns.join(', ')}. ${data.days[i].concernText.trim()}`), ''] : []),
      `Client: ${data.client.trim()}`, `HHA / Caregiver: ${data.caregiver.trim()}`, `${type === 'weekly' ? 'Week' : 'Service date'}: ${datesText(type, data)}`, '', ...(rec.office && !rec.entered ? ['Hours for payroll:'] : []),
      ...worked(data).map(i => `${nm(i)}: ${data.days[i].shifts.map(shiftText).join(', ')}, ${dur(dayMin(type, data, i))}`), `Total: ${totalText(totalMin(type, data))}`, '',
      `Submission ID: ${rec.no}`, `Submitted: ${fmtStamp(rec.submittedAt)}`, '', `${rec.office && !rec.entered ? 'The original signed timesheet' : `The completed timesheet, with tasks${rec.entered ? '' : ' and signatures'},`} is attached as a PDF. The same PDF is filed in the client’s folder in the Office Administrator Portal.`].join('\n');
  };
  const csv = rows => { const c = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    return '\ufeff' + [['Submission ID', 'Version', 'Type', 'Client', 'HHA / Caregiver', 'Start date', 'End date', 'Days worked', 'Hours', 'Minutes', 'Submitted', 'Status', 'Email'], ...rows.map(r => [r.no, r.version, r.type === 'weekly' ? 'Weekly' : 'Daily', r.client, r.caregiver, fmtUS(r.start), fmtUS(r.end), r.days.length, dec(r.minutes), r.minutes, fmtStamp(r.submittedAt), r.status, r.mail && r.mail.status])].map(r => r.map(c).join(',')).join('\r\n'); };

  return { TZ, DAYS, GROUPS, TASK_IDS, TASK_NAME, CONCERNS, NOTICES, STATEMENT, MAX, addDays, weekday, weekOf, isDate, local, moment, fmtDate, fmtUS, fmtTime, fmtStamp,
    empty, emptyDay, dateOf, slots, slotName, dayName, shiftMin, dayMin, worked, totalMin, dur, dec, totalText, spans, overlap, ended, late, datesText, shiftText, dayKey, dropStale, inkBox, inkPath, clean, finalData, altered, unsigned, officeFix, officeEntry, officeProblems, payStart, isPay, hm, idle, typedHours, payOpen, payroll, payLate, payGone, payEdit, payBrief, clash, clashText, changes, dayProblems, headProblems, problems, hasConcern,
    weekText, nameKey, similar, fullName, flagOverlaps, tracker, said, oneDay, noteLines, signedAt, dayBreak, summary, listed, subject, fileName, emailText, csv };
});
