/* Draws the finished timesheet as a PDF: a daily sheet, or the weekly form, which is always exactly one page. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./sheet.js'));
  else root.TimesheetPdf = make(root.Sheet);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';
  const NAVY = '#0b2a5b', INK = '#111418', LINE = '#3d4350', TINT = '#e6eef8';
  // rec: {type, data, no, version, submittedAt, demo}
  function draw(doc, rec, logo) {
    const { type, data } = rec, L = 36, R = 576, W = R - L, weekly = type === 'weekly', on = S.worked(data);
    const f = (b, size, color) => doc.font(b ? 'bold' : 'body').fontSize(size).fillColor(color || INK);
    const text = (s, x, y, w, o) => doc.text(s, x, y, Object.assign({ width: w, lineBreak: false }, o));
    const fit = (s, x, y, w, b, size, o, color) => { let z = size; f(b, z, color); while (z > 3.8 && doc.widthOfString(s) > w) f(b, z -= .25, color); text(s, x, y + (size - z) / 2, w + 2, o); };
    const hl = (y, x1, x2, lw) => doc.moveTo(x1, y).lineTo(x2, y).lineWidth(lw || .6).strokeColor(LINE).stroke();
    const vl = (x, y1, y2) => doc.moveTo(x, y1).lineTo(x, y2).lineWidth(.6).strokeColor(LINE).stroke();
    const sig = (s, x, y, w, h) => {
      if (!s) return;
      if (s.typed) { // a typed name becomes a drawn handwriting-style signature: outlines, not text. Letters that style lacks use the plain font
        const fk = doc.font('script')._font.font, has = [...s.by].every(c => fk.hasGlyphForCodePoint(c.codePointAt(0))), run = (has ? fk : doc.font('body')._font.font).layout(s.by), b = run.bbox, k = Math.min((w - 4) / (b.maxX - b.minX), (h - 2) / (b.maxY - b.minY), 62 / (has ? fk : doc._font.font).unitsPerEm);
        doc.save().translate(x + (w - (b.maxX - b.minX) * k) / 2 - b.minX * k, y + (h + (b.maxY - b.minY) * k) / 2 + b.minY * k).scale(k, -k).fillColor('#10296b'); let at = 0;
        run.glyphs.forEach((gl, n) => { const q = run.positions[n], d = gl.path.toSVG(); if (d) doc.save().translate(at + q.xOffset, q.yOffset).path(d).fill('#10296b').restore(); at += q.xAdvance; }); doc.restore(); return;
      }
      const [bx, by, bw, bh] = S.inkBox(s.s), k = Math.min(w / bw, h / bh); // the whole drawing, in proportion
      doc.save().translate(x + (w - bw * k) / 2 - bx * k, y + (h - bh * k) / 2 - by * k).scale(k).lineWidth((h > 36 ? 1.6 : 1.1) / k).lineCap('round').lineJoin('round').path(S.inkPath(s.s)).stroke('#10296b').restore();
    };
    const tick = (x, y, yes) => {
      doc.roundedRect(x, y, 8, 8, 1.6).lineWidth(.8);
      if (yes) { doc.fillAndStroke(NAVY, NAVY); doc.moveTo(x + 1.8, y + 4.2).lineTo(x + 3.4, y + 5.9).lineTo(x + 6.3, y + 2.3).lineWidth(1.2).strokeColor('#fff').stroke(); }
      else doc.strokeColor('#6b7484').stroke();
    };
    const box = (y1, y2, x2) => doc.roundedRect(L, y1, (x2 || R) - L, y2 - y1, 5).lineWidth(1.3).strokeColor(INK).stroke();
    const signer = s => (!s ? 'Not signed' : `${s.by}${s.role === 'representative' ? ' (authorized representative)' : ''}`);
    const fixed = i => !!rec.office && S.altered(type, data, i), RED = '#9a1c13';
    const typedIn = rec.entered, officeNote = yy => { // who corrected it, why, and what the signatures cover
      const any = on.some(fixed), o = rec.office || typedIn; doc.roundedRect(L, yy, W, 24, 4).lineWidth(1).strokeColor(RED).stroke();
      fit(typedIn ? `Entered by the office: ${typedIn.by}, ${S.fmtStamp(typedIn.at)}. Not signed electronically.${rec.office ? ` Corrected by ${o.by}, ${S.fmtStamp(o.at)}.` : ''}` : `Corrected by the office: ${o.by}, ${S.fmtStamp(o.at)}. ${any ? (weekly ? 'Days marked “Corrected” were changed after signing. Their signatures are the originals.' : 'This timesheet was changed after signing. Its signatures are the originals.') : 'Every day matches what was signed.'}`, L + 6, yy + 3, W - 14, true, 7.4, {}, RED);
      fit(`Reason: ${o.reason.replace(/\s+/g, ' ')}`, L + 6, yy + 13, W - 14, false, 7.4);
    };
    let page = 1, y;
    const foot = () => {
      const st = `${typedIn ? 'Entered by the office' : rec.local ? 'Completed and signed electronically' : 'Submitted electronically'} ${S.fmtStamp(rec.submittedAt)}  |  ${rec.local ? 'Form ID' : 'Submission ID'} ${rec.no}${rec.version > 1 ? `  |  Revised version ${rec.version}` : ''}`;
      fit(`${rec.demo ? 'DEMO, sample data  |  ' : ''}${st}  |  Page ${page}`, L, 770, W, false, 6.8, { align: 'center' }, '#4a5160');
    };
    const next = title => {
      doc.addPage(); page++; foot();
      f(true, 14); text(title, L, 34, W); fit(`${data.client}  |  ${data.caregiver}  |  ${S.datesText(type, data)}`, L, 53, W, false, 9); hl(70, L, R, 1.2); y = 80;
    };

    // ---- header ----
    if (logo) doc.image(logo, L, 32, { width: 168 });
    f(true, 19); text(weekly ? 'Weekly Timesheet' : 'Daily Timesheet', 330, 26, R - 330, { align: 'right' });
    f(true, 10.5, NAVY); text('Personal Care / Homemaker', 330, 49, R - 330, { align: 'right' });
    f(false, 8.4); text('13426 Cedar Rd, Cleveland Heights, OH 44118', 330, 63, R - 330, { align: 'right' });
    text('Phone: 216-290-6800  •  Fax: 216-290-6900', 330, 75, R - 330, { align: 'right' });
    doc.moveTo(L, 93).lineTo(R, 93).lineWidth(1.4).strokeColor('#14304f').stroke(); foot();
    const line = (label, v, x, yy, x2) => { f(true, 9.6); text(label, x, yy, 150); const a = x + doc.widthOfString(label) + 6; hl(yy + 13, a, x2); fit(v, a + 3, yy, x2 - a - 4, false, 9.6); };
    line('HHA / Caregiver name', data.caregiver, L, 104, 312); line('Client name', data.client, 324, 104, R);
    fit(`${weekly ? 'Week' : 'Service date'}: ${S.datesText(type, data)}     ${rec.local ? 'Form' : 'Submission'} ID: ${rec.no}${rec.version > 1 ? `     Revised version ${rec.version}` : ''}`, L, 123, W, false, 8.4); y = 138;

    if (weekly) {
      // ---- every service day with its own two signatures ----
      const X = [L, 98, 152, 250, 312, 444, R], hh = 17, lh = i => (data.days[i].shifts.length > 2 ? 7.3 : 8.4), rh = i => Math.max(25, 4 + lh(i) * data.days[i].shifts.length), top = y - 4, stamp = v => { const t = S.local(Date.parse(v)); return `${+t.date.slice(5, 7)}/${+t.date.slice(8)} ${S.fmtTime(t.time)}`; };
      const bot = top + hh + S.DAYS.reduce((n, _, i) => n + (data.days[i].on ? rh(i) : 12), 0);
      doc.save().roundedRect(L, top, W, bot - top, 5).clip().rect(L, top, W, hh).fill(TINT).restore();
      ['Day', 'Date', 'Clock in / Clock out', 'Total hours', 'HHA / Caregiver signature', 'Client signature'].forEach((h, i) => { f(true, 8); text(h, X[i], top + 4, X[i + 1] - X[i], { align: 'center' }); });
      y = top + hh;
      S.DAYS.forEach((_, i) => {
        const name = S.slotName(type, data, i), d = data.days[i], h = d.on ? rh(i) : 12, m = S.dayMin(type, data, i); hl(y, L, R); f(true, d.on ? 8.4 : 7.6, d.on ? INK : '#7b8494'); text(name, L + 5, y + h / 2 - (fixed(i) ? 9 : 5), 60); if (fixed(i)) { f(true, 6.6, RED); text('Corrected', L + 5, y + h / 2 + 2, 60); }
        if (d.on) {
          f(false, 8.2); text(S.fmtUS(S.dateOf(type, data, i)), X[1], y + h / 2 - 5, X[2] - X[1], { align: 'center' });
          d.shifts.forEach((s, k) => fit(`${S.fmtTime(s.in)} to ${S.fmtTime(s.out)}${s.next ? ' +1' : ''}`, X[2] + 2, y + h / 2 - lh(i) / 2 * d.shifts.length + lh(i) * k - .5, X[3] - X[2] - 4, false, d.shifts.length > 2 ? 7 : 8, { align: 'center' }));
          f(true, 8.2); text(S.dur(m), X[3], y + h / 2 - 9, X[4] - X[3], { align: 'center' }); fit(S.dec(m) + (S.dayBreak(d) ? `, ${S.dayBreak(d)} min break` : ''), X[3] + 1, y + h / 2 + 1, X[4] - X[3] - 4, false, 7, { align: 'center' });
[[d.cgSig, 4], [d.clSig, 5]]
.forEach(([s, c]) => { if (!s) { if (typedIn) { f(false, 7.4, '#4a5160'); text('Not signed', X[c], y + h / 2 - 4, X[c + 1] - X[c], { align: 'center' }); } return; } const w = X[c + 1] - X[c] - 6; fit(`E-signed: ${s.by}${s.role === 'representative' ? ' (rep.)' : ''}`, X[c] + 3, y + h / 2 - 9, w, true, 7.4, { align: 'center' }, NAVY); fit(`${stamp(s.at || rec.submittedAt)}${fixed(i) ? ', before correction' : ''}`, X[c] + 3, y + h / 2 + 1, w, false, 7, { align: 'center' }, '#3b4454'); });
        }
        y += h;
      });
      X.slice(1, -1).forEach(x => vl(x, top, bot)); box(top, bot); y = bot + 4;
      box(y, y + 17); vl(X[3], y, y + 17); f(true, 9); text('Weekly total', L, y + 3.500, X[3] - L - 8, { align: 'right' }); fit(S.totalText(S.totalMin(type, data)), X[3] + 6, y + 3.500, R - X[3] - 12, true, 9.4); y += 22;

      // ---- tasks on the left, notes and concerns on the right, sized to the space that is left ----
      const M = 334, ty = y, rows = S.GROUPS.length + S.TASK_IDS.length, base = rec.office || typedIn ? 700 : 727, sh = Math.max(40, Math.min(92, base - 20 - ty - rows * 10.4)), floor = base - sh - 4, // large signatures, smaller only when the week is very full
         kh = Math.min(12.4, (floor - ty - 16) / rows), tb = ty + 16 + rows * kh, cw = 17, tx = i => M - 7 * cw + i * cw, z = Math.min(7.8, kh * .69), k8 = Math.min(1, (kh - 1.6) / 8);
      doc.save().roundedRect(L, ty, M - L, tb - ty, 5).clip().rect(L, ty, M - L, 16).fill(TINT);
      let gy = ty + 16; S.GROUPS.forEach(g => { doc.rect(L, gy, M - L, kh).fill(TINT); gy += (g[1].length + 1) * kh; }); doc.restore();
      f(true, 9); text('Tasks Performed', L + 7, ty + 3, 160); S.DAYS.forEach((_, i) => { f(true, 7, data.days[i].on ? INK : '#7b8494'); text(S.slotName(type, data, i).slice(0, 3), tx(i), ty + 4.500, cw, { align: 'center' }); });
      y = ty + 16;
      S.GROUPS.forEach(g => { hl(y, L, M); f(true, z - .4, NAVY); text(g[0].toUpperCase(), L + 7, y + kh / 2 - z * .6, 200); y += kh;
        g[1].forEach(t => { hl(y, L, M, .4); fit(t[0] === 'other' ? 'Other (described in the notes)' : t[1], L + 7, y + kh / 2 - z * .62, tx(0) - L - 10, false, z);
          S.DAYS.forEach((_, i) => { vl(tx(i), y, y + kh); if (data.days[i].on) { doc.save().translate(tx(i) + cw / 2 - 4 * k8, y + kh / 2 - 4 * k8).scale(k8); tick(0, 0, data.days[i].tasks.includes(t[0])); doc.restore(); } }); y += kh; }); });
      doc.roundedRect(L, ty, M - L, tb - ty, 5).lineWidth(1.3).strokeColor(INK).stroke();
      const NX = M + 7, NW = R - NX, one = v => v.trim().replace(/\s+/g, ' '), items = on.map(i => { const d = data.days[i]; return { n: S.slotName(type, data, i), t: [d.tasks.includes('other') ? 'Other task: ' + one(d.other) + '.' : '', one(d.notes)].filter(Boolean).join(' '), c: d.concerns.length ? `CONCERN REPORTED. ${d.concerns.join(', ')}: ${one(d.concernText)}` : '' }; }).filter(v => v.t || v.c).concat(S.said(data) ? [{ n: 'Additional comments', t: one(S.said(data)), c: '' }] : []);
      doc.save().roundedRect(NX, ty, NW, tb - ty, 5).clip().rect(NX, ty, NW, 16).fill(TINT).restore(); f(true, 9); text('Daily Notes and Concerns', NX + 7, ty + 3, NW);
      const o = { width: NW - 14, lineGap: 0 }, run = (size, go) => { let yy = ty + 20; const put = (b, v, c) => { f(b, size, c); if (go) doc.text(v, NX + 7, yy, o); yy += doc.heightOfString(v, o); }; items.forEach(v => { put(true, v.n, NAVY); if (v.t) put(false, v.t); if (v.c) put(true, v.c, '#9a1c13'); yy += size * .4; }); return yy; };
      let size = 8.6; while (size > 3.4 && run(size) > tb - 2) size -= .1; if (items.length) run(size, true); else { f(false, 8.2, '#4a5160'); text('No notes or concerns entered.', NX + 7, ty + 22, NW - 14); }
      rec.noteSize = size; doc.roundedRect(NX, ty, NW, tb - ty, 5).lineWidth(1.3).strokeColor(INK).stroke(); y = tb + 5;
      // The two drawn signatures, once each. The table above shows who signed for each day, and when.
      const sw = (W - 8) / 2, big = sh >= 60; [['HHA / Caregiver signature', data.cgSig], ['Client signature', data.clSig]].forEach(([n, s], k) => {
        const x = L + k * (sw + 8), when = s && (s.typed ? 'Typed ' : 'Drawn ') + S.fmtStamp(s.at || rec.submittedAt); doc.roundedRect(x, y, sw, sh, 5).lineWidth(1.3).strokeColor(INK).stroke(); f(true, 7.8); text(n, x + 7, y + 5, 120); if (!s) { if (typedIn) { f(false, 8.4, '#4a5160'); text('Not signed electronically', x, y + sh / 2 - 2, sw, { align: 'center' }); } return; }
        if (big) { sig(s, x + 8, y + 16, sw - 16, sh - 32); doc.moveTo(x + 8, y + sh - 14).lineTo(x + sw - 8, y + sh - 14).lineWidth(.6).strokeColor('#8b94a3').stroke(); fit(signer(s), x + 8, y + sh - 11.5, sw / 2 - 10, true, 7.4); fit(when, x + sw / 2, y + sh - 11, sw / 2 - 8, false, 6.8, { align: 'right' }, '#4a5160'); }
        else { fit(signer(s), x + 7, y + 16, 124, false, 7.4); fit(when, x + 7, y + 27, 124, false, 6.6, {}, '#4a5160'); sig(s, x + 134, y + 3, sw - 140, sh - 6); }
      }); y += sh + 4;
      if (rec.office || typedIn) { officeNote(y - 1); y += 27; }
    } else {
      // ---- one service day, large signatures ----
      const d = data.days[0], m = S.dayMin(type, data, 0), X = [L, 116, 196, 276, 376, 446, R], hh = 20, rh = 21, top = y, bot = top + hh + rh * d.shifts.length;
      doc.save().roundedRect(L, top, W, bot - top, 5).clip().rect(L, top, W, hh).fill(TINT).restore();
      ['Day', 'Date', 'Clock in', 'Clock out', 'Break', 'Hours'].forEach((h, i) => { f(true, 9); text(h, X[i], top + 5, X[i + 1] - X[i], { align: 'center' }); });
      d.shifts.forEach((s, k) => { const yy = top + hh + k * rh, sm = S.shiftMin(data.start, s); hl(yy, L, R);
        [S.dayName(data.start), data.start ? S.fmtUS(data.start) : '', S.fmtTime(s.in), S.fmtTime(s.out) + (s.next ? ' (next day)' : ''), s.brk ? `${s.brk} min` : 'None', sm ? `${S.dur(sm)}  (${S.dec(sm)})` : ''].forEach((v, i) => fit(v, X[i] + 2, yy + 5, X[i + 1] - X[i] - 4, i === 0 || i === 5, 9.4, { align: 'center' })); });
      X.slice(1, -1).forEach(x => vl(x, top, bot)); box(top, bot); y = bot + 6;
      box(y, y + 21, R); f(true, 10); text('Total hours worked', L, y + 5, 216, { align: 'right' }); vl(260, y, y + 21); fit(S.totalText(m), 268, y + 5, 300, true, 10.5); y += 30;
      const ty = y, cols = [[0, 1], [2, 4], [3, 5]], cx = [0, 236, 400, W]; let ym = 0;
      f(true, 11); text('Tasks Performed', L + 8, y + 7, 200); y += 27;
      cols.forEach((c, k) => { let yy = y; c.forEach(gi => { const g = S.GROUPS[gi]; f(true, 7.8, NAVY); text(g[0].toUpperCase(), L + 8 + cx[k], yy, cx[k + 1] - cx[k] - 12); yy += 13; g[1].forEach(t2 => { const x = L + 8 + cx[k], yes = d.tasks.includes(t2[0]); tick(x, yy + 1.5, yes); fit(t2[1], x + 13, yy, cx[k + 1] - cx[k] - 24, yes, 8.8); yy += 15; }); yy += 5; }); ym = Math.max(ym, yy); });
      if (d.tasks.includes('other')) { f(false, 9); const o = 'Other: ' + d.other.trim(); doc.text(o, L + 8, ym, { width: W - 16 }); ym = doc.y + 4; }
      box(ty, ym + 2); y = ym + 12;
      if (y + (rec.office || typedIn ? 170 : 138) > 700) next('Signatures');
      const half = (W - 14) / 2;
      [['HHA / Caregiver signature', data.cgSig, d.cgSig], ['Client signature', data.clSig, d.clSig]].forEach(([n, s, on1], k) => { const x = L + k * (half + 14); doc.roundedRect(x, y, half, 128, 5).lineWidth(1.2).strokeColor(INK).stroke(); f(true, 9); text(n, x + 8, y + 6, half); sig(s, x + 10, y + 18, half - 20, 78); hl(y + 98, x + 8, x + half - 8); fit(signer(s), x + 8, y + 102, half - 16, true, 9.2); if (s) { f(false, 7.6, '#4a5160'); text('Signed ' + S.fmtStamp((on1 && on1.at) || s.at || rec.submittedAt || Date.now()) + (fixed(0) ? ', before the office correction' : ''), x + 8, y + 115, half); } });
      y += 138; if (rec.office || typedIn) { officeNote(y - 4); y += 26; }
    }
    fit(S.STATEMENT + (weekly && !typedIn ? ' Each person gave one signature and signed electronically for each day shown, at the time shown.' : ''), L, y, W, true, 7.8, { align: 'center' }); y += weekly ? 10 : 14;
    S.NOTICES.forEach((n, i) => { fit('•  ' + n, L + 4, y, W - 8, i === 1, 6.9); y += 8.6; }); y += 8; if (weekly) return;

    // ---- notes, concerns, and who signed when ----
    const notes = on.filter(i => { const d = data.days[i]; return d.notes.trim() || d.concerns.length; });
    if (notes.length) {
      const title = 'Daily Notes and Concerns';
      if (y > 690) next(title); else { f(true, 11); text(title, L, y, W); y += 18; }
      notes.forEach(i => {
        const d = data.days[i], body = d.notes.trim(), con = d.concerns.length ? `CONCERN REPORTED. ${d.concerns.join(', ')}: ${d.concernText.trim()}` : '', o = { width: W - 10 };
        f(false, 9); let h = 15 + (body ? doc.heightOfString(body, o) + 6 : 0); if (con) { f(true, 9); h += doc.heightOfString(con, { width: W - 22 }) + 14; }
        if (y + h > 756) next(title + ', continued');
        f(true, 9.4, NAVY); text(`${S.dayName(S.dateOf(type, data, i))}, ${S.fmtUS(S.dateOf(type, data, i))}`, L, y, 300); y += 14;
        if (body) { f(false, 9); doc.text(body, L + 5, y, o); y = doc.y + 5; }
        if (con) { f(true, 9); const ch = doc.heightOfString(con, { width: W - 22 }); doc.rect(L + 5, y, W - 10, ch + 8).lineWidth(1).fillAndStroke('#fdeeee', '#b3261e'); f(true, 9, '#7d1711'); doc.text(con, L + 11, y + 4, { width: W - 22 }); y += ch + 13; }
        hl(y, L, R, .4); y += 7;
      });
    }
    if (S.said(data)) { const o = { width: W - 10 }; f(false, 9); const h = 30 + doc.heightOfString(S.said(data), o); if (y + h > 756) next('Additional Comments'); else { f(true, 11); text('Additional Comments', L, y, W); y += 17; } f(false, 9); doc.text(S.said(data), L + 5, y, o); }
  }
  function render(PDFDocument, rec, assets) {
    return new Promise((ok, no) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 0, info: { Title: rec.type === 'weekly' ? 'Weekly Timesheet' : 'Daily Timesheet', Author: 'Hayer Home Healthcare' } });
      const chunks = []; doc.on('data', c => chunks.push(c)); doc.on('end', () => ok(chunks)); doc.on('error', no);
      try { doc.registerFont('body', assets.body); doc.registerFont('bold', assets.bold); doc.registerFont('script', assets.script); draw(doc, rec, assets.logo); doc.end(); } catch (e) { no(e); }
    });
  }
  return { render };
});
