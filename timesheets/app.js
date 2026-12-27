'use strict';
{
const S = window.Sheet, H = window.Hayer, $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let user = null, skew = 0, sheet = null, view = '', acts = {}, onInput = null, leave = null;
const nowMs = () => (H.now ? H.now() : Date.now() + skew);
const clock = o => { if (o && o.now) skew = o.now - Date.now(); return o; };
let quiet = false; const api = async (m, p, b, k) => { try { return clock(await H.api(m, quiet && m === 'GET' && /^\/office\//.test(p) ? p + (p.includes('?') ? '&' : '?') + 'quiet=1' : p, b, k)); } catch (e) { if (e.status === 401 && user) { user = null; signIn('You were signed out to keep records private. Please sign in again.'); } if (e.mustChange) changePassword(); throw e; } };
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4500); };
const show = (html, a, inp) => { $('#toast').classList.remove('on'); $('#help').hidden = !['landing', 'edit', 'sent'].includes(view); main.innerHTML = html; document.body.classList.remove('nav'); document.body.classList.toggle('portal', !!user && (view === 'office' || office())); acts = { home, ...a }; /* the logo on every login page goes to Timesheets */ onInput = inp || null; };
const top = () => { scrollTo(0, 0); const h = main.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
const STATUS = { submitted: ['Submitted', ''], returned: ['Correction requested', 'bad'], approved: ['Approved', 'ok'], replaced: ['Replaced by a revision', 'off'] };
const tag = s => `<span class="tag ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
const scriptSize = n => Math.min(150, Math.round(900 / Math.max(1, n.length * .42)));
const ink = s => (!s ? '' : s.typed ? `<svg viewBox="0 0 1000 200" role="img" aria-label="Typed signature of ${esc(s.by)}"><text class="script" x="500" y="105" text-anchor="middle" dominant-baseline="central" font-size="${scriptSize(s.by)}">${esc(s.by)}</text></svg>` : !s.s ? '' : `<svg viewBox="${S.inkBox(s.s).join(' ')}" role="img" aria-label="Signature of ${esc(s.by)}"><path class="ink" d="${S.inkPath(s.s)}"/></svg>`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const I = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  hand: I('<path d="M12 20s-7-4.3-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7c0 5-7 9.300-7 9.300z"/><path d="M8.500 13h2l1.200-2 1.600 3.500 1-1.500h1.700"/>'),
  lock: I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>'),
  folder: I('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  home: I('<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>'), people: I('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.500 2.700-5.500 6-5.500s6 2 6 5.500M16 5.300a3 3 0 0 1 0 5.600M17.500 14c2.200.600 3.500 2.300 3.500 5"/>'), person: I('<circle cx="12" cy="8" r="3.600"/><path d="M5 20c0-4 3-6.300 7-6.300s7 2.300 7 6.300"/>'),
  pay: I('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.600"/><path d="M6.500 9.500h.01M17.500 14.500h.01"/>'),
  safe: I('<path d="M12 3l7 3v5.500c0 4.500-3 7.700-7 9.500-4-1.800-7-5-7-9.500V6z"/><path d="M8.800 12l2.300 2.300 4.300-4.600"/>'),
  list: I('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'), find: I('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'), gear: I('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>'), mail: I('<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M4 7.500l8 6 8-6"/>'), out: I('<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'), bars: I('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  trash: I('<path d="M4 7h16M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/>'),
  file: I('<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>')
};

// ---- events ----
main.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && acts[b.dataset.a]) { e.preventDefault(); acts[b.dataset.a](b.dataset.v, b); } });
// Some viewers (a locked-down frame or webview) silently block the browser's own form submission, which leaves buttons dead.
// So a button press or the Enter key runs the form's checks and its handler directly.
const formGo = f => { const b = f.querySelector('button:not([type=button])'); if (b && b.disabled) return; if (!f.noValidate && !f.checkValidity()) {
  // Say what is missing on the page itself, because some viewers never show the browser's own bubble.
  const x = f.querySelector(':invalid:not(fieldset)'), err = f.querySelector('#err'), l = x.labels && x.labels[0], n = l ? [...l.childNodes].filter(c => c.nodeType === 3).map(c => c.data).join('').trim() : '';
  if (err) { err.textContent = x.validity.valueMissing ? `Please fill in: ${n || 'the marked box'}` : x.validationMessage; err.hidden = false; }
  f.reportValidity(); return;
}
  f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); };
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && b.form && b.type === 'submit') { e.preventDefault(); formGo(b.form); } });
document.addEventListener('keydown', e => { const t = e.target; if (e.key === 'Enter' && !e.isComposing && t.form && t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'file'].includes(t.type)) { e.preventDefault(); formGo(t.form); } });
main.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (acts[f.dataset.s]) acts[f.dataset.s](Object.fromEntries(new FormData(f)), f); });
for (const t of ['input', 'change']) main.addEventListener(t, e => onInput && onInput(e.target, t));
const busy = async (btn, fn) => { if (btn) btn.disabled = true; try { await fn(); } catch (e) { toast(e.message); } finally { if (btn) btn.disabled = false; } };
// Client names that match as each letter is typed. Every typed part must begin a word of the name, in any order and any case.
function clientSearch(f) {
  const box = f.elements.q, pop = f.querySelector('#ql'), opts = f.querySelector('#qo'), note = f.querySelector('#qn'); let at = -1;
  const items = () => [...opts.children], parts = v => S.nameKey(v.replace(/,/g, ' ')).split(' ').filter(Boolean);
  const close = () => { pop.hidden = true; at = -1; box.setAttribute('aria-expanded', false); box.removeAttribute('aria-activedescendant'); };
  const mark = (name, q) => name.split(' ').map(w => { const n = Math.max(0, ...q.filter(t => S.nameKey(w).startsWith(t)).map(t => t.length)); return n ? `<mark>${esc(w.slice(0, n))}</mark>${esc(w.slice(n))}` : esc(w); }).join(' ');
  const point = i => { const l = items(); at = i; l.forEach((o, k) => o.setAttribute('aria-selected', k === i)); if (l[i]) { box.setAttribute('aria-activedescendant', l[i].id); l[i].scrollIntoView({ block: 'nearest' }); } else box.removeAttribute('aria-activedescendant'); };
  const draw = async () => {
    if (!parts(box.value).length) return close();
    if (!data) try { await reload(); } catch { return close(); }
    const q = parts(box.value); if (!q.length || !box.isConnected) return close();
    const l = folders().filter(g => { const w = parts(g.name); return q.every(t => w.some(x => x.startsWith(t))); });
    note.textContent = l.length ? plural(l.length, 'matching client') : 'No client name starts with those letters.';
    opts.innerHTML = l.map((g, i) => `<div role="option" id="qo-${i}" data-c="${g.id}" aria-selected="false">${ICON.folder}<span><span>${mark(g.name, q)}</span><span class="sm mid">${plural(g.list.length, 'timesheet')}${g.inactiveAt ? ', Inactive' : ''}</span></span></div>`).join('') + `<div role="option" id="qo-${l.length}" class="qall" aria-selected="false">${ICON.find}<span>Search all timesheets for “${esc(box.value.trim())}”</span></div>`;
    pop.hidden = false; box.setAttribute('aria-expanded', true); point(-1); opts.scrollTop = 0;
  };
  const pick = o => { if (!o.dataset.c) return formGo(f); f.reset(); close(); filt = {}; go('#office-folder-' + o.dataset.c); };
  box.oninput = draw; box.onfocus = draw; box.onblur = close;
  box.onkeydown = e => {
    if (e.isComposing || pop.hidden) return; const n = items().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); point((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); point(at <= 0 ? n - 1 : at - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); e.stopPropagation(); pick(items()[at]); }
  };
  pop.onmousedown = e => e.preventDefault(); // keeps the box focused while a name is pressed
  opts.onclick = e => { const o = e.target.closest('[role=option]'); if (o) pick(o); };
  return close;
}
// The office top bar: menu button, logo, quick search and the round profile menu.
function who() {
  const w = $('#who'); w.hidden = !user; if (!user) { w.innerHTML = ''; document.body.classList.remove('portal', 'nav'); return; }
  const a = user.name.trim().split(/\s+/), init = (a[0][0] + (a.length > 1 ? a[a.length - 1][0] : '')).toUpperCase();
  w.innerHTML = `<div class="bar"><button id="navb" aria-label="Open the office menu">${ICON.bars}</button><button id="blogo" aria-label="Office dashboard"><img src="logo-nav.webp" alt="" width="900" height="227"></button><span class="bt">Hayer Home Healthcare, LLC</span>
    <form id="qs" role="search"><input type="search" name="q" role="combobox" aria-label="Search clients, caregivers or submission ID" aria-autocomplete="list" aria-expanded="false" aria-controls="ql" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Search client, caregiver or ID"><button aria-label="Search">${ICON.find}</button><div id="ql" hidden><p id="qn" class="sm mid" role="status"></p><div id="qo" role="listbox" aria-label="Matching clients"></div></div></form>
    <div class="prof"><button id="pf" aria-haspopup="true" aria-expanded="false" aria-controls="pm" aria-label="Profile menu for ${esc(user.name)}"><span class="av">${esc(init)}</span></button>
    <div id="pm" hidden><div class="pn1"><b>${esc(user.name)}</b><span>${user.manager ? 'Lead administrator' : 'Administrator'}</span></div><button data-p="#office-profile">${ICON.person}Profile</button><button data-p="#office-setup">${ICON.gear}Account</button><button data-p="#office-email">${ICON.mail}Email Delivery Status Settings<span id="mb"></span></button><button data-p="#office-backups">${ICON.safe}Backup Status</button><button id="signout">${ICON.out}Sign Out</button></div></div></div>`;
  const pm = $('#pm'), pf = $('#pf'), open = on => { pm.hidden = !on; pf.setAttribute('aria-expanded', on); };
  pf.onclick = () => { open(pm.hidden); if (!pm.hidden) pm.querySelector('button').focus(); }; w.onkeydown = e => { if (e.key === 'Escape' && !pm.hidden) { open(false); pf.focus(); } };
  pm.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { open(false); go(b.dataset.p); }; }); $('#blogo').onclick = () => { filt = {}; go('#office'); };
  $('#navb').onclick = () => { if (view !== 'office') return go('#office'); document.body.classList.toggle('nav'); };
  const closeList = clientSearch($('#qs'));
  $('#qs').onsubmit = e => { e.preventDefault(); const q = e.target.elements.q.value.trim(); if (!q) return; e.target.reset(); closeList(); filt = { q }; go('#office-search'); };
  $('#signout').onclick = async () => { await H.api('POST', '/logout').catch(() => {}); user = null; data = null; signIn('You are signed out.', true); }; badges();
}
document.addEventListener('click', e => { if ($('#pm') && !$('#pm').hidden && !e.target.closest('.prof')) { $('#pm').hidden = true; $('#pf').setAttribute('aria-expanded', false); } if (document.body.classList.contains('nav') && !e.target.closest('.menu,#navb')) document.body.classList.remove('nav'); });
const unsent = () => (data ? data.records.filter(r => ['pending', 'failed'].includes(r.mail.status)).length : 0);
const badges = () => { const n = data && data.prefs.alerts ? unsent() : 0; if ($('#mb')) $('#mb').innerHTML = n ? `<span class="tag warn">${n}</span>` : ''; if ($('#pf')) $('#pf').classList.toggle('dot', !!n); };

// ---- TIMESHEETS: the two doors ----
// H.local: the copy on the public website. It has no server, so nothing is sent or filed; the caregiver takes the PDF to the office.
const TAKE = 'Print it and bring it to the office, or fax it to <b>216-290-6900</b>. Please do not send it by regular email or text, because it has private health information.';
function landing() {
  view = 'landing'; sheet = null;
  if (H.local) return show(`<div class="stack land"><div><h1>Timesheets</h1><p class="mid">For Hayer Home Healthcare caregivers. No username or password needed.</p></div><div class="doors">
    ${[['weekly', 'Weekly Timesheet', 'Several days, one form.'], ['daily', 'Daily Timesheet', 'One day of work.']].map(([k, n, t], i) => `<button class="door" data-a="go" data-v="#${k}">${ICON.hand}<span class="n">${i + 1}</span><b>${n}</b><span>${t}</span><span class="btn go">Fill out and sign</span></button>`).join('')}</div>
    <div class="note"><b>How it works</b><ol class="how"><li>Fill in the timesheet and sign it. The client signs too.</li><li>Download or print the finished PDF.</li><li>Print it and bring it to the office, or fax it to <b>216-290-6900</b>, by Monday at 12:00 PM.</li></ol><b>The website does not send your timesheet to the office.</b></div></div>`, { go: v => go(v) });
  show(`<div class="stack land"><div><h1>Timesheets</h1><p class="mid">Choose one to continue.</p></div><div class="doors">
    <button class="door" data-a="go" data-v="#weekly">${ICON.hand}<span class="n">1</span><b>HHA / Caregiver</b><span>Complete and submit Weekly or Daily Timesheets.</span><span class="btn go">Fill out a timesheet</span><span class="sm mid">No username or password needed</span></button>
    <button class="door" data-a="go" data-v="#office">${ICON.lock}<span class="n">2</span><b>Hayer HHC Administrator</b></button></div>
</div>`, { go: v => go(v) });
}

// ---- office sign in ----
const pwField = (l, n, c, x = '') => `<label class="f">${l} ${req}<input name="${n}" type="password" autocomplete="${c}" ${x} required></label>`;
const errBox = '<p class="note bad" id="err" role="alert" hidden></p>';
const fail = e => { const x = $('#err'); if (!x) return toast(e.message); x.textContent = e.message; x.hidden = false; };
const send = async (f, fn) => { const b = f.querySelector('.btn.go'); b.disabled = true; $('#err').hidden = true; try { await fn(); } catch (e) { fail(e); } finally { b.disabled = false; } };
const back = '<button class="link" data-a="home">Back to Timesheets</button>', home = () => go('#timesheets');
// The office login pages: brand on blue, one white card with a header.
const card = (title, body, under = '', over = '') => `<div class="lg"><div class="gate"><div class="lgb"><button type="button" class="emb" data-a="home" aria-label="Hayer Home Healthcare. Go to the Timesheets home page"><img src="emblem.png" width="480" height="469" alt=""></button></div><div class="lgc">${over}<h1>${title}</h1><div class="lgi">${body}</div></div>${under}</div></div>`;
const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl2" d="M4 20 20 4"/></svg>';
function signIn(msg, good) {
  leave = null; sheet = null; view = 'signin'; if (dlg.open) dlg.close(); who(); let creds; const enter = r => { user = r.user; who(); route(); };
  const kept = H.keep('user-id') || ''; // Remember Me keeps only the user ID on this device, never the password
  show(card('LOGIN', `${msg ? `<p class="note ${good ? 'ok' : 'warn'}">${esc(msg)}</p>` : ''}<form data-s="in" class="stack" novalidate>${errBox}<label class="f">User ID<input class="big" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Enter your user ID." value="${esc(kept)}"></label><div class="f"><label for="pw">Password</label><div class="pwx"><input class="big" id="pw" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Enter your password."><button type="button" id="showpw" aria-label="Show password" aria-pressed="false">${EYE}</button></div></div>
    <button class="btn go amber">LOGIN</button><div class="row sp"><label class="ck rem"><input type="checkbox" name="remember" ${kept ? 'checked' : ''}><span>Remember Me</span></label><button type="button" class="link nh" id="nh" data-a="help" aria-expanded="false" aria-controls="nhp">Need help signing in?</button></div>
    <div id="nhp" class="nhp" hidden><button type="button" class="link nh" data-a="forgot">Forgot Password?</button><p class="sm mid">Reset your password using your registered email address. The email also shows your user ID.</p></div></form>`, '<button class="link wh" data-a="home">Back to Timesheets</button>', '<p class="lgs">AUTHORIZED HAYER OFFICE STAFF ONLY</p>'),
  { home, help: (_, b) => { const on = $('#nhp').hidden; $('#nhp').hidden = !on; b.setAttribute('aria-expanded', on); if (on) $('#nhp button').focus(); }, forgot: () => go('#forgot'),
    in: (v, f) => send(f, async () => { const miss = !v.username.trim() ? ['username', 'Enter your user ID.'] : !v.password ? ['password', 'Enter your password.'] : null; if (miss) { f.elements[miss[0]].focus(); throw new Error(miss[1]); } creds = v; const r = clock(await H.api('POST', '/login', { username: v.username, password: v.password })); H.keep('user-id', v.remember ? v.username.trim() : null); if (!r.needCode) return enter(r);
      main.innerHTML = card('Enter your sign-in code', `<p class="mid">Open your authenticator app for the 6-digit code.</p><form data-s="code" class="stack"><label class="f">6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" required></label>${errBox}<button class="btn go amber">Continue</button></form>`); $('[name=code]').focus(); }),
    code: (v, f) => send(f, async () => enter(clock(await H.api('POST', '/login', { ...creds, code: v.code })))) });
  $('#showpw').onclick = () => { const b = $('#showpw'), on = b.getAttribute('aria-pressed') !== 'true'; $('[name=password]').type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); };
}
function forgot() {
  view = 'forgot';
  // One answer for everyone: it never says whether an email address was right.
  const sentNote = () => show(card('Check your email', `<p class="note ok"><b>Request received.</b> If the email address you entered is registered, a password reset link is on its way to it.</p><ol class="how"><li>Open the email from Hayer Home Healthcare. Check the spam folder too.</li><li>Open the link. It works once, for 30 minutes.</li><li>Choose your new password, then sign in.</li></ol><p class="mid sm">Nothing after a few minutes? Please verify your information and try again.</p><br><button class="btn go amber" data-a="back">Back to Login</button>`), { back: () => go('#office') });
  show(card('Forgot Password?', `<p class="mid">Enter your registered email address. We will send a link to choose a new password.</p><form data-s="send" class="stack" novalidate><label class="f">Registered email address ${req}<input name="email" type="email" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Enter your email address."></label>${errBox}<button class="btn go amber">Send reset link</button></form>`, '<button class="link wh" data-a="back">Back to Login</button>'),
  { back: () => go('#office'), send: (v, f) => send(f, async () => { if (!v.email.trim()) throw new Error('Enter your registered email address.'); await H.api('POST', '/forgot', { email: v.email }); sentNote(); }) });
}
function reset(token) {
  view = 'reset'; history.replaceState(null, '', '#office');
  show(card('Choose a new password', `<p class="mid">Use at least 10 characters. A few unrelated words are easy to remember.</p><form data-s="set" class="stack"><label class="f">New user ID (leave blank to keep the one in the email)<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="60"></label>${pwField('New password', 'password', 'new-password', 'minlength="10"')}${pwField('New password again', 'again', 'new-password')}${errBox}<button class="btn go amber">Save</button></form>`),
    { set: (v, f) => send(f, async () => { if (v.password !== v.again) throw new Error('The two passwords do not match.'); await H.api('POST', '/reset', { token, username: v.username, password: v.password }); user = null; changed2(!!v.username.trim()); }) });
}
// Shown only after the server has saved the new password.
function changed2(id) {
  view = 'reset'; if (id) H.keep('user-id', null);
  show(card('Password changed', `<p class="note ok"><b>Your new password is saved${id ? ', and your user ID was changed' : ''}.</b> Anyone still signed in to this account was signed out.</p><br><button class="btn go amber" data-a="in">Go to Login</button>`), { in: () => signIn() }); top();
}
function changePassword() {
  view = 'password';
  show(card('Choose your own password', `<p class="mid">Use at least 10 characters. A few unrelated words are easy to remember.</p><form data-s="pw" class="stack">${pwField('Temporary password', 'current', 'current-password')}${pwField('New password', 'next', 'new-password', 'minlength="10"')}${errBox}<button class="btn go amber">Save password</button></form>`),
    { pw: (v, f) => send(f, async () => { user = (await api('POST', '/password', v)).user; route(); }) });
}

// ---- the timesheet as printed ----
const signer = s => `${esc(s.by)}${s.role === 'representative' ? ' (authorized representative)' : ''}`;
function paper(s) {
  const D = s.data, T = s.type, wk = T === 'weekly', bx = on => `<span class="bx${on ? ' x' : ''}"></span>`, tot = S.totalMin(T, D);
  const head = `<header><img src="logo.png" alt=""><div><h2>${wk ? 'Weekly' : 'Daily'} Timesheet</h2><b>Personal Care / Homemaker</b><br>13426 Cedar Rd, Cleveland Heights, OH 44118<br>Phone: 216-290-6800 • Fax: 216-290-6900</div></header>
  <div class="pl"><div>HHA / Caregiver name<span>${esc(D.caregiver)}</span></div><div>Client name<span>${esc(D.client)}</span></div><div>${wk ? 'Week' : 'Service date'}<span>${S.datesText(T, D)}</span></div></div>`;
  const lines = S.noteLines(T, D), notes = `<div class="nbox"><h3>Daily Notes and Concerns</h3>${lines.map(v => `<p class="${v.c ? 'cn2' : ''}">${v.n ? `<b>${esc(v.n)}:</b> ` : ''}${esc(v.t)}</p>`).join('') || '<p>No notes or concerns entered.</p>'}</div>`;
  const typedIn = s.entered, end = `${typedIn ? `<div class="fxn"><b>Entered by the office: ${esc(typedIn.by)}, ${S.fmtStamp(typedIn.at)}. Not signed electronically.</b><br>Reason: ${esc(typedIn.reason)}</div>` : ''}<p class="end">${S.STATEMENT}</p>`;
  if (!wk) {
    const d = D.days[0];
    return `<div class="pw"><div class="paper" role="group" aria-label="Daily timesheet as printed">${head}
    <table class="t3"><thead><tr><th>Day</th><th>Date</th><th>Clock in</th><th>Clock out</th>${S.dayBreak(d) ? '<th>Break</th>' : ''}<th>Total hours</th></tr></thead><tbody>${d.shifts.map(x => { const m = S.shiftMin(D.start, x); return `<tr><th>${S.dayName(D.start)}</th><td>${D.start ? S.fmtUS(D.start) : ''}</td><td>${S.fmtTime(x.in)}</td><td>${S.fmtTime(x.out)}${x.next ? ' (next day)' : ''}</td>${S.dayBreak(d) ? `<td>${x.brk ? x.brk + ' min' : 'None'}</td>` : ''}<td><b>${m ? S.dur(m) : ''}</b></td></tr>`; }).join('')}</tbody></table>
    <div class="tot w"><span>Total hours worked</span><b>${S.dur(tot)}</b></div>
    <div class="tk"><h3>Tasks Performed</h3><div>${[[0, 1], [2, 4], [3, 5]].map(c => `<div>${c.map(k => `<h4>${esc(S.GROUPS[k][0])}</h4>${S.GROUPS[k][1].map(t => `<p>${bx(d.tasks.includes(t[0]))} ${esc(t[1])}</p>`).join('')}`).join('')}</div>`).join('')}</div>${d.tasks.includes('other') ? `<p>Other: ${esc(d.other)}</p>` : ''}</div>${notes}
    <div class="ps">${[['HHA / Caregiver signature', D.cgSig], ['Client signature', D.clSig]].map(([n, x]) => `<div><b>${n}</b><div class="sv">${ink(x)}</div><b>${x ? signer(x) : typedIn ? 'Not signed' : '&nbsp;'}</b></div>`).join('')}</div>${end}</div></div>`;
  }
  return `<div class="pw"><div class="paper" role="group" aria-label="Weekly timesheet as printed">${head}
  <table class="t1"><colgroup><col><col><col><col><col><col></colgroup><thead><tr><th>Day</th><th>Date</th><th>Clock in / Clock out</th><th>Total hours</th><th>HHA / Caregiver signature</th><th>Client signature</th></tr></thead><tbody>${S.DAYS.map((_, i) => { const n = S.slotName(T, D, i), d = D.days[i], m = S.dayMin(T, D, i); return d.on ? `<tr><th>${n}</th><td>${S.fmtUS(S.dateOf(T, D, i))}</td><td>${d.shifts.map(x => (x.in && x.out ? `${S.fmtTime(x.in)} to ${S.fmtTime(x.out)}${x.next ? ' +1' : ''}` : '')).join('<br>')}</td><td><b>${m ? S.dur(m) : ''}</b>${S.dayBreak(d) ? `<br>${S.dayBreak(d)} min break` : ''}</td>${[[d.cgSig, D.cgSig], [d.clSig, D.clSig]].map(([x, g]) => `<td class="es">${x ? ink(g) : typedIn ? 'Not signed' : ''}</td>`).join('')}</tr>` : `<tr class="off"><th>${n}</th><td></td><td></td><td></td><td></td><td></td></tr>`; }).join('')}</tbody></table>
  <div class="tot"><span>Weekly total hours</span><b>${S.dur(tot)}</b></div>
  <div class="t2 half">${[[0, 1, 4], [2, 3, 5]].map((gs, side) => `<table class="t2"><colgroup><col><col><col><col><col><col><col><col></colgroup><thead><tr><th>${side ? '' : 'Tasks Performed'}</th>${S.DAYS.map((_, i) => `<th>${S.slotName(T, D, i).slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${gs.map(k => S.GROUPS[k]).map(g => `<tr class="g"><th colspan="8">${esc(g[0])}</th></tr>${g[1].map(t => `<tr><th>${esc(t[1])}</th>${D.days.map(d => `<td>${d.on ? bx(d.tasks.includes(t[0])) : ''}</td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table>`).join('')}</div>${notes}
  <div class="ps one">${[['HHA / Caregiver signature', D.cgSig], ['Client signature', D.clSig]].map(([n, x]) => `<div><b>${n}</b><div class="sv">${ink(x)}</div>${x ? signer(x) : typedIn ? 'Not signed' : '&nbsp;'}</div>`).join('')}</div>${end}</div></div>`;
}

// ---- caregiver: Daily and Weekly timesheets ----
let timer, saving = Promise.resolve(), dirty = false, blocked = false, openDay = 0, tried = false, kindOf = 'weekly';
const office = () => !!sheet && sheet.status === 'office'; // an administrator is correcting a filed timesheet
const bare = () => office() && !!(sheet.add || sheet.entered); // typed in by the office: it has no signatures, and never asks for any
const ctabs = on => (sheet && ['returned', 'office'].includes(sheet.status) ? '' : `<nav class="picks" aria-label="Timesheet type">${[['weekly', 'Weekly Timesheet', 'Several days, one form'], ['daily', 'Daily Timesheet', 'One form for each day']].map(([k, n, t]) => `<button data-a="tab" data-v="${k}" aria-current="${k === on}"><b>${n}</b><span>${t}</span></button>`).join('')}</nav>`);
const SUBMIT = H.local ? 'Finish and make PDF' : 'Submit timesheet';
const store = v => (kindOf === 'fix' ? H.keepNow('fix', v) : H.keep(kindOf, v));
const SAVED = H.local ? 'Kept until you close this tab' : 'Saved on this device';
const saveNote = m => { const e = $('#save'); if (e) e.textContent = m; };
function save() {
  clearTimeout(timer);
  return (saving = saving.then(async () => {
    if (!dirty || !sheet || blocked || office()) return !blocked;
    const s = sheet; dirty = false; saveNote('Saving…');
    try {
      if (!s.id) { const n = await api('POST', '/sheets', { type: s.type }); s.id = n.id; s.key = n.key; s.rev = n.rev; store({ id: s.id, key: s.key }); }
      s.rev = (await api('PUT', '/sheets/' + s.id, { rev: s.rev, data: s.data }, s.key)).rev; if (!dirty) saveNote(SAVED); return true;
    } catch (e) { dirty = true; if (e.offline) { saveNote('Not saved. Keep this page open; trying again.'); timer = setTimeout(save, 5000); } else { blocked = e.status === 409; saveNote('Not saved'); toast(e.message); } return false; }
  }));
}
const changed = () => { dirty = true; saveNote('Saving…'); clearTimeout(timer); timer = setTimeout(save, 700); };
addEventListener('beforeunload', e => { if (dirty && !H.demo) e.preventDefault(); });
addEventListener('visibilitychange', () => { if (document.hidden && dirty) save(); });
const today = () => S.local(nowMs()).date;
const req = '<b class="req" aria-hidden="true">*</b>', err = f => `<p class="err" id="e-${f}" hidden></p>`;
// Daily, several days: one form, filed as one Daily Timesheet for each day.
const split = () => !!sheet && kindOf === 'daily' && sheet.type === 'weekly' && !office();
// Fill in once: times, tasks and notes typed one time go on every selected day. A day whose times were changed by hand keeps its own times.
let once = false, same = null; const SAME = ['tasks', 'other', 'notes'], canOnce = () => sheet.type === 'weekly' && (!office() || bare()), sameKey = d => JSON.stringify(SAME.map(k => d[k])), clone = l => l.map(x => ({ ...x }));
const noTimes = d => d.shifts.every(x => !x.in && !x.out), empty1 = d => noTimes(d) && !d.tasks.length && !d.notes.trim(), follows = i => once && JSON.stringify(sheet.data.days[i].shifts) === JSON.stringify(same.shifts);
const takeSame = d => { same = { tasks: d.tasks.slice(), other: d.other, notes: d.notes, shifts: clone(d.shifts) }; };
const spread = (was = JSON.stringify(same && same.shifts)) => { if (!once) return; const D = sheet.data, l = S.worked(D); (l.length ? l : [0]).forEach(i => { const d = D.days[i]; SAME.forEach(k => { d[k] = k === 'tasks' ? same.tasks.slice() : same[k]; }); if (!d.on || noTimes(d) || JSON.stringify(d.shifts) === was) d.shifts = clone(same.shifts); }); };
const probs = () => (bare() ? S.officeProblems : S.problems)(sheet.type, sheet.data, nowMs());

async function openForm(k) {
  kindOf = k; let kept = store(), s = null;
  if (Array.isArray(kept)) { try { const l = []; for (const x of kept) l.push({ ...(await api('GET', '/sheets/' + x.id, null, x.key)), key: x.key }); sheet = null; return madeView(l); } catch { store(kept = null); } }
  if (kept) try { s = { ...(await api('GET', '/sheets/' + kept.id, null, kept.key)), key: kept.key }; } catch (e) { if (e.status !== 404) throw e; store(null); }
  if (k === 'fix' && !s) return show(`<div class="stack"><h1>This correction link no longer works</h1><p>It may have expired or already been used. Call the office at 216-290-6800 for a new one.</p><button class="btn" data-a="home">Back to Timesheets</button></div>`, { home });
  if (s && s.status === 'submitted') { if (k === 'fix' || H.local) { sheet = s; return sentView(true); } store(null); s = null; }
  const start = k === 'weekly' ? S.weekOf(today()) : '';
  sheet = s || { id: null, key: null, type: k, status: 'draft', rev: 0, version: 0, data: S.empty(k, start) }; if (sheet.type === 'weekly' && !sheet.data.start && !sheet.data.end) { sheet.data.start = S.weekOf(today()); sheet.data.end = S.addDays(sheet.data.start, 6); }
  startEdit();
}
function startEdit() {
  dirty = blocked = tried = false; view = 'edit'; if (sheet.status === 'draft') sheet.data.days.forEach(d => d.shifts.forEach(x => { delete x.brk; })); // breaks are no longer asked for if (sheet.status === 'returned') S.dropStale(sheet.type, sheet.data); // days the office changed need signing again
  openDay = sheet.type === 'daily' ? 0 : S.worked(sheet.data).find(i => S.dayProblems('weekly', sheet.data, i, nowMs()).length) ?? S.worked(sheet.data)[0] ?? -1;
  { const days = sheet.data.days, l = S.worked(sheet.data), used = l.filter(i => !empty1(days[i])); once = canOnce() && new Set(used.map(i => sameKey(days[i]))).size < 2; takeSame(days[used[0] ?? l[0] ?? 0]); if (once) { spread(); openDay = -1; } }
  leave = office() ? () => !dirty || new Promise(ok => { ask('Leave without saving?', sheet.add ? 'This timesheet has not been saved.' : 'Your correction has not been saved.', 'Leave', async () => { dirty = false; ok(true); }); dlg.addEventListener('close', () => setTimeout(() => ok(false)), { once: true }); }) : async () => { if (dirty && !(await save()) && !blocked) { toast('This page has changes that are not saved yet. Check your connection.'); return false; } return true; };
  editor();
}
let dayWeek = ''; // Daily: the week whose days are showing
const setDay = v => { sheet.data.start = $('#date').value = v; if (v) dayWeek = S.weekOf(v); edited(); };
const WHYS = ['Copied from a signed paper timesheet', 'Caregiver could not use the online form'];
function editor() {
  dayWeek = S.weekOf(sheet.data.start || today()); const D = sheet.data, wk = sheet.type === 'weekly', fix = sheet.status === 'returned', off = office(), add = off && !!sheet.add, un = bare();
  show(`${off ? '<button class="link" data-a="cancel">Cancel and go back</button>' : fix ? '' : back}${ctabs(split() ? 'daily' : sheet.type)}<div class="ed"><div><div class="row sp"><h1>${add ? 'Add ' : off ? 'Correct ' : ''}${wk && !split() ? 'Weekly' : 'Daily'} Timesheet${split() ? 's' : ''}</h1><span class="sm mid" id="save" role="status">${sheet.id ? SAVED : ''}</span></div>
    <p class="mid">${add ? `For <b>${esc(D.client)}</b>. Fill it in and save. It is filed in this client’s folder.` : off ? 'Change what is wrong and save. The original stays on file.' : split() ? 'Each day you select becomes its own Daily Timesheet. Each person signs once.' : wk ? 'Tick the days for this client, fill them in, then each person signs once.' : 'For one client and one day of work.'} ${req} means required.</p>
    ${fix ? `<p class="note bad"><b>The office asked for a change:</b> ${esc(sheet.reason)}</p>` : ''}
    ${un ? `<p class="note"><b>${add ? 'It will be' : 'This timesheet is'} marked “Entered by the office”, with no signatures.</b> The office cannot sign for the caregiver or client. ${add ? 'After saving, you can send it to them to sign.' : ''}</p>` : ''}${off && !un ? '<div class="note"><b>The PDF stays the original timesheet, exactly as it was signed.</b> What you correct here changes the hours in this portal and in payroll. To get a PDF with the new hours, use “Request a correction”, so the caregiver and client sign them.<br><button class="btn sm" data-a="restore">Restore the signed entries</button></div>' : ''}
    <section class="sec"><h2>Employee and client</h2><div class="g2"><div><label class="f">HHA / Caregiver name ${req}<input id="caregiver" value="${esc(D.caregiver)}" maxlength="80" ${off ? 'autocomplete="off" list="cgl"' : 'autocomplete="name"'} required></label>${off ? `<datalist id="cgl">${people().map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>` : ''}${err('caregiver')}</div>
      <div><label class="f">Client name ${req}<input id="client" value="${esc(D.client)}" maxlength="80" autocomplete="off" ${add ? 'readonly' : ''} required></label>${err('client')}</div>
      ${wk ? `<div><label class="f">Week start date ${req}<input type="date" min="2000-01-01" max="2099-12-31" id="date" value="${D.start}" required></label>${err('date')}</div><div><label class="f">Week end date ${req}<input type="date" id="end" value="${D.end}" required></label>${err('end')}</div>`
    : ''}</div></section>
    ${wk ? '' : `<section class="sec" id="days" tabindex="-1"><h2>Service day worked ${req}</h2><p class="mid">Tap the day you worked.</p><div class="row wkn"><button type="button" class="btn sm" data-a="on" data-v="0">Today</button><button type="button" class="btn sm" data-a="on" data-v="-1">Yesterday</button><button type="button" class="btn sm" data-a="wk1" data-v="-7">Previous week</button><button type="button" class="btn sm" data-a="wk1" data-v="0">This week</button><button type="button" class="btn sm" data-a="wk1" data-v="7">Next week</button></div>
      ${fix || off ? '' : `<div class="row"><b>Worked more than one day?</b><button type="button" class="btn" data-a="many" data-v="all">Select all days</button><button type="button" class="btn" data-a="many" data-v="mf">Monday to Friday</button><button type="button" class="btn" data-a="many" data-v="">Choose several days</button></div>`}
      <p class="sm mid" id="wkof"></p><div class="dayc" id="chips" role="radiogroup" aria-label="Service day worked"></div><p class="note" id="picked" role="status"></p><label class="f half">Or choose any date<input type="date" min="2000-01-01" max="2099-12-31" id="date" value="${D.start}"></label>${err('date')}</section>`}
    ${wk ? `<section class="sec" id="days" tabindex="-1"><h2>Service days ${req}</h2>${off && !un ? '' : `<div class="row wkn"><button type="button" class="btn sm" data-a="wk" data-v="-7">Previous week</button><button type="button" class="btn sm" data-a="wk" data-v="0">This week</button><button type="button" class="btn sm" data-a="wk" data-v="7">Next week</button></div><div class="dayc" id="chips" role="group" aria-label="Choose the service days"></div><div class="row"><button type="button" class="btn" data-a="pick" data-v="all">Select all days</button><button type="button" class="btn" data-a="pick" data-v="mf">Monday to Friday</button><button type="button" class="link" data-a="pick" data-v="none">Clear</button></div>`}${err('days')}</section>` : ''}<div id="body"></div><section class="sec"><h2>Additional comments</h2><label class="f">${wk && !split() ? 'Anything else about this week (optional)' : 'Anything else the office should know (optional)'}<textarea id="comments" maxlength="${S.MAX.comments}">${esc(D.comments || '')}</textarea></label>${err('comments')}</section>${off ? '' : '<section class="sec" id="sigsec"><h2>Signatures</h2><p><b>Client Signature:</b> You must hand the device directly to the client or their authorized representative to sign personally.</p><div class="sigs" id="sigs"></div></section>'}
    <section class="sec foot"><div class="hrs big"><span>${split() ? 'Total, all days' : wk ? 'Weekly total' : 'Daily total'}</span><b class="num" id="total"></b></div>
      ${add ? `<label class="f">Why is the office adding this? ${req}<textarea id="why" maxlength="200" required>${esc(sheet.reason)}</textarea></label><div class="row">${WHYS.map(w => `<button type="button" class="btn sm" data-a="why" data-v="${w}">${w}</button>`).join('')}</div>` : ''}<div id="left" aria-live="polite"></div><div class="row"><button class="btn" data-a="preview">Preview timesheet</button><button class="btn go grow" id="send" data-a="send">${add ? 'Save timesheet' : off ? 'Save correction' : SUBMIT}</button></div>
      <p class="sm mid">${add ? 'Saving makes the PDF, files it in this client’s folder, and emails it to the office.' : off ? 'Saving makes a new version and PDF, and emails it to the office.' : H.local ? 'This makes your PDF. <b>It does not send it to the office.</b> You print and bring it, or fax it.' : 'Your timesheet goes to the Hayer Home Healthcare office right away.'}</p>${sheet.version || add ? '' : '<button class="link" data-a="wipe">Clear this form</button>'}</section></div>
    <aside class="side" aria-label="Live copy of the timesheet"><div><p class="sm mid">Your timesheet fills in as you go</p><div id="live"></div></div></aside></div>`,
  { home, cancel: () => go(sheet.add ? '#office-folder-' + sheet.add : '#office-rec-' + sheet.sub), why: v => { sheet.reason = $('#why').value = v; edited(); }, restore: () => { const was = JSON.stringify(sheet.data); sheet.data = JSON.parse(JSON.stringify(sheet.signed)); if (JSON.stringify(sheet.data) !== was) dirty = true; openDay = wk ? S.worked(sheet.data)[0] : 0; editor(); toast('The entries and both signatures are back as signed. Save the correction to keep this.'); }, tab: k => go('#' + k), sign: f => trySign(f), more1: f => trySign(f, true), wk: shiftWeek, wk1: v => { dayWeek = +v ? S.addDays(dayWeek, +v) : S.weekOf(today()); update(); }, on: v => setDay(S.addDays(today(), +v)), many: v => manyDays(v), pick: pickDays, copyall: copyAll, send: (_, b) => (add ? saveNew(b) : off ? saveFix(b) : split() ? submitDays(b) : submit(b)), preview, rmday: v => ask('Remove this service day?', add ? 'Its times and tasks will be cleared.' : off ? 'It will not be on the corrected timesheet. The original stays on file.' : 'Its times, tasks and signatures will be cleared.', 'Remove day', async () => { sheet.data.days[+v] = S.emptyDay(false); openDay = once ? -1 : S.worked(sheet.data)[0] ?? -1; spread(); body(); edited(); }),
    day: v => { openDay = openDay === +v ? -1 : +v; body(); const e = $('#dh' + v); if (e) e.scrollIntoView({ block: 'nearest' }); },
    more: p => shiftRows(p, l => { l.push({ in: '', out: '', next: false }); }), less: v => shiftRows(v.startsWith('d') ? 'd' : '', l => { l.splice(+v.replace('d', ''), 1); }),
    open2: v => go('#office-rec-' + v), jump: v => { const [d, f] = v.split('|'); jump(d === '' ? null : +d, f); }, wipe: () => ask('Clear this form?', 'Everything entered on this timesheet will be removed.', 'Clear form', async () => { clearTimeout(timer); dirty = false; await saving; if (sheet.id) await api('DELETE', '/sheets/' + sheet.id, null, sheet.key); store(null); await openForm(kindOf); top(); }) }, input);
  if (off) $('#help').hidden = true; body();
}
const open7 = () => S.DAYS.map((_, i) => i).filter(i => i < S.slots('weekly', sheet.data) && !sheet.data.days[i].on);
function pickDays(v) {
  const D = sheet.data, n = S.slots('weekly', D); if (!n) { tried = true; errors(); return jump(null, 'date'); }
  D.days.forEach((d, i) => { if (once && !d.on) d = D.days[i] = S.emptyDay(false); d.on = i < n && (v === 'all' || (v === 'mf' && S.weekday(S.dateOf('weekly', D, i)) % 6 !== 0)); }); spread(); if (!(D.days[openDay] || {}).on) openDay = once ? -1 : S.worked(D)[0] ?? -1; body(); edited();
}
function shiftWeek(v) {
  const D = sheet.data, from = D.start || S.weekOf(today()), n = D.start && D.end ? S.slots('weekly', D) : 7; D.start = +v ? S.addDays(from, +v) : S.weekOf(today()); D.end = S.addDays(D.start, Math.max(1, n) - 1); $('#date').value = D.start; $('#end').value = D.end; body(); edited();
}
function copyAll() {
  const D = sheet.data, from = D.days[openDay], rest = S.worked(D).filter(i => i !== openDay), key = d => JSON.stringify([d.shifts, d.tasks, d.other]), blank = key(S.emptyDay(true));
  const go2 = async () => { rest.forEach(i => Object.assign(D.days[i], { shifts: from.shifts.map(s => ({ ...s })), tasks: from.tasks.slice(), other: from.other })); body(); edited(); toast(`Copied to ${plural(rest.length, 'day')}. Check each day before ${bare() ? 'saving' : 'signing'}.`); };
  if (rest.some(i => ![blank, key(from)].includes(key(D.days[i])))) ask('Replace what is on the other days?', 'Their times and tasks will be replaced with the ones from this day.', 'Replace', go2); else go2();
}
function shiftRows(p, change) {
  const shared = once && p !== 'd', was = JSON.stringify(same && same.shifts), l = (shared ? same : sheet.data.days[openDay]).shifts, n = l.length; change(l); if (shared) spread(was); body(); edited(); if (l.length > n) $(`#${p}in${n}`).focus();
}
function setOnce(on) {
  const D = sheet.data, l = S.worked(D), used = l.filter(i => !empty1(D.days[i])); if (!on) { once = false; openDay = l[0] ?? -1; body(); return update(); }
  const from = used.includes(openDay) ? D.days[openDay] : D.days[used[0] ?? l[0] ?? 0], go2 = async () => { takeSame(from); once = true; openDay = -1; spread(); body(); edited(); };
  if (new Set(used.map(i => sameKey(D.days[i]))).size > 1) { $('#once').checked = false; ask('Use the same tasks and notes on every day?', `The tasks and notes from ${dayShort(D.days.indexOf(from))} replace the ones on the other selected days. Times you already entered stay.`, 'Use for all days', go2); } else go2();
}
// Daily: from one day to several, keeping what is already typed. Signatures are given again, because they cover the days shown.
async function manyDays(v) {
  clearTimeout(timer); const old = sheet, D = old.data, W = S.empty('weekly', dayWeek); await saving; Object.assign(W, { caregiver: D.caregiver, client: D.client, comments: D.comments || '' });
  const i = D.start ? S.weekday(D.start) : 0; W.days[i] = { ...D.days[0], on: !!D.start, cgSig: null, clSig: null }; if (old.id) await api('DELETE', '/sheets/' + old.id, null, old.key).catch(() => {}); store(null);
  sheet = { id: null, key: null, type: 'weekly', status: 'draft', rev: 0, version: 0, data: W }; startEdit(); if (v) pickDays(v); else changed();
}
function ask(title, msg, yes, fn) {
  dlg.innerHTML = `<form method="dialog"><h2>${title}</h2><p>${msg}</p><div class="row"><button type="button" class="btn" id="an">Cancel</button><button type="button" class="btn red" id="ay">${yes}</button></div></form>`; dlg.showModal();
  $('#an').onclick = () => dlg.close(); $('#ay').onclick = () => { dlg.close(); fn().catch(e => toast(e.message)); };
}
const filled = i => !S.dayProblems(sheet.type, sheet.data, i, nowMs()).some(p => !/Sig$/.test(p.field)); // everything but signatures
const BOTH = [['cgSig', 'HHA / Caregiver'], ['clSig', 'Client']], dayShort = i => { const w = S.dateOf(sheet.type, sheet.data, i); return `${S.dayName(w).slice(0, 3)} ${+w.slice(5, 7)}/${+w.slice(8)}`; };
// The two drawn signatures, and separately who signed for one day and when.
const sigPair = D => BOTH.map(([f, n]) => { const x = D[f]; return `<div class="sig on"><b>${n} signature</b>${x ? `${ink(x)}<span class="sm">${signer(x)}<br>${x.typed ? 'Typed' : 'Drawn'} ${S.fmtStamp(x.at)}</span>` : '<span>Not signed</span>'}</div>`; }).join('');
const daySigs = (T, D, i) => BOTH.map(([f, n]) => { const x = D.days[i][f]; return `<p class="sm">${n}: ${x ? `<b>e-signed</b> by ${signer(x)}, ${S.fmtStamp(x.at)}${S.late(S.dateOf(T, D, i), Date.parse(x.at)) ? ' <span class="tag warn">More than 3 business days later</span>' : ''}` : 'not signed'}</p>`; }).join('');
function sigBoxes() {
  const D = sheet.data, on = S.worked(D);
  return BOTH.map(([f, n]) => {
    const x = D[f], done = on.filter(i => D.days[i][f]), ready = on.filter(i => !D.days[i][f] && filled(i)), wait = on.filter(i => !D.days[i][f] && !filled(i));
    if (!x) return `<div><button type="button" id="s-${f}" class="sig" data-a="sign" data-v="${f}"><b>${n} signature ${req}</b><em>Tap to draw or type your signature</em></button>${err(f)}</div>`;
    return `<div><div class="sig on"><b>${n} signature</b>${ink(x)}<span class="sm">${signer(x)}. ${x.typed ? 'Typed' : 'Drawn'} ${S.fmtStamp(x.at)}. </span><button type="button" class="btn sm" data-a="sign" data-v="${f}">Clear and sign again</button>${done.length ? `<span class="sm"><b>Signed for:</b> ${done.map(dayShort).join(', ')}</span>` : ''}${ready.length ? `<button type="button" id="s-${f}" class="btn go" data-a="more1" data-v="${f}">Sign for ${plural(ready.length, done.length ? 'more day' : 'day')}</button>` : ''}${wait.length ? `<span class="sm mid">Fill in first: ${wait.map(dayShort).join(', ')}</span>` : ''}</div>${err(f)}</div>`;
  }).join('');
}
const timePart = (d, p) => `<section class="sec"><h2>${p ? 'Times for this day' : 'Time worked'}</h2>${d.shifts.map((s, k) => `<fieldset class="nof shift">${d.shifts.length > 1 ? `<legend class="row sp"><b>Shift ${k + 1}</b><button type="button" class="link" data-a="less" data-v="${p}${k}">Remove</button></legend>` : ''}<div class="times"><label class="f">Clock-In Time ${req}<input type="time" id="${p}in${k}" value="${s.in}" required></label><label class="f">Clock-Out Time ${req}<input type="time" id="${p}out${k}" value="${s.out}" required></label>${s.brk ? `<label class="f">Break Time (minutes)<input type="number" inputmode="numeric" min="0" max="${S.MAX.break}" step="1" id="${p}brk${k}" value="${s.brk || ''}" placeholder="0" aria-describedby="bh${k}"></label>` : ''}<div class="hrs"><b class="num" id="${p}hr${k}"></b><span>worked</span></div></div>
      <label class="ck sm2"><input type="checkbox" id="${p}nx${k}" ${s.next ? 'checked' : ''}><span>Ended the next day (overnight shift)</span></label>${s.brk ? `<p class="sm mid" id="bh${k}">Break Time: enter only an unpaid break, if you took one. It is taken off the total hours.</p>` : ''}${err(p + 'in' + k)}${err(p + 'out' + k)}${err(p + 'brk' + k)}</fieldset>`).join('')}${d.shifts.length < S.MAX.shifts ? `<button type="button" class="btn wide" data-a="more" data-v="${p}">Add another shift${once && !p ? '' : ' this day'}</button>` : ''}</section>`;
const tasksPart = d => `<section class="sec" id="tasks" tabindex="-1"><h2>Tasks performed ${req}</h2><p class="sm mid">Check every task you did. At least one is required.</p>${err('tasks')}<div class="tasks">${S.GROUPS.map(g => `<fieldset class="nof"><legend><h3>${esc(g[0])}</h3></legend>${g[1].map(t => `<label class="ck"><input type="checkbox" data-t="${t[0]}" ${d.tasks.includes(t[0]) ? 'checked' : ''}><span>${esc(t[1])}</span></label>`).join('')}${g[1][0][0] === 'other' ? `<div id="ob" ${d.tasks.includes('other') ? '' : 'hidden'}><label class="f">Describe the other task ${req}<input id="other" maxlength="${S.MAX.other}" value="${esc(d.other)}"></label>${err('other')}</div>` : ''}</fieldset>`).join('')}</div></section>`;
const notesPart = d => `<label class="f">Daily notes (optional)<textarea id="notes" maxlength="${sheet.type === 'weekly' ? 600 : S.MAX.notes}">${esc(d.notes)}</textarea></label>${sheet.type === 'weekly' ? '<p class="sm mid" id="wk"></p>' : ''}${err('notes')}`;
const concernPart = d => `<p class="f"><b>Any issue or concern?</b> Leave blank if there was none.</p><div class="chips">${S.CONCERNS.map(c => `<label><input type="checkbox" data-c="${esc(c)}" ${d.concerns.includes(c) ? 'checked' : ''}>${esc(c)}</label>`).join('')}</div>
      <div id="con" class="stack" ${d.concerns.length ? '' : 'hidden'}><p class="note bad"><b>Call the office now at 216-290-6800.</b> Do not wait for the timesheet. In an emergency call 911 first.</p><div><label class="f">What happened, and what did you do? ${req}<textarea id="ctext" maxlength="${S.MAX.concern}">${esc(d.concernText)}</textarea></label>${err('ctext')}</div></div>`;
function dayForm(i) {
  const D = sheet.data, d = D.days[i], nm = S.dayName(S.dateOf(sheet.type, D, i)), copy = !once && sheet.type === 'weekly' && (!office() || bare()) && S.worked(D).length > 1;
  const copyBtn = copy ? '<section class="sec"><button type="button" class="btn wide" data-a="copyall">Use these times and tasks for all selected days</button><p class="sm mid">Then change any day that was different. Notes and concerns are not copied.</p></section>' : '';
  return `${timePart(d, once ? 'd' : '')}
    ${once ? `<section class="sec">${concernPart(d)}</section>` : `${tasksPart(d)}<section class="sec"><h2>Notes and concerns</h2>${notesPart(d)}${concernPart(d)}</section>${copyBtn}`}${office() && !bare() ? `<section class="sec"><h2>Signatures${nm ? ` for ${nm}, ${S.fmtDate(S.dateOf(sheet.type, D, i))}` : ''}</h2><p class="sm mid">The original signatures. They cannot be changed or redrawn here.</p><div id="sigs">${daySigs(sheet.type, D, i)}</div></section>` : ''}`;
}
const onceBox = () => (!canOnce() ? '' : `<section class="sec once" id="oncebox"><label class="ck"><input type="checkbox" id="once" ${once ? 'checked' : ''}><span><b>Fill in once for all selected days</b></span></label>${once ? `<p class="sm mid">Enter the times, tasks and notes here one time. They go on every day you selected. Each person also signs only once.</p>${timePart(same, '')}${tasksPart(same)}<section class="sec"><h2>Notes</h2>${notesPart(same)}</section>` : '<p class="sm mid">Off: you fill in each day separately. Turn it on to enter everything one time.</p>'}</section>${once && S.worked(sheet.data).length ? '<p class="mid" id="daysnote"><b>Your days.</b> Open a day only if its times were different, or to report a concern.</p>' : ''}`);
function body() {
  const D = sheet.data, on = S.worked(D);
  $('#body').innerHTML = sheet.type === 'daily' ? dayForm(0) : onceBox() + (on.map(i => `<section class="dcard${openDay === i ? ' open' : ''}"><button type="button" class="dh" id="dh${i}" data-a="day" data-v="${i}" aria-expanded="${openDay === i}"><span><b>${S.slotName('weekly', D, i)}</b> <span class="mid">${D.start ? S.fmtUS(S.addDays(D.start, i)) : ''}</span></span><span class="row" id="ds${i}"></span></button>${openDay === i ? `<div class="db"><div class="row dsel"><label class="f grow">Service day and date ${req}<select id="slot">${[i, ...open7()].sort((a, b) => a - b).map(n => `<option value="${n}" ${n === i ? 'selected' : ''}>${S.slotName('weekly', D, n)}, ${S.fmtUS(S.addDays(D.start, n))}</option>`).join('')}</select></label><button type="button" class="link" data-a="rmday" data-v="${i}">Remove this day</button></div>${dayForm(i)}</div>` : ''}</section>`).join('') || '<p class="note">No days selected yet. Tick the days above, or press “Select all days”.</p>');
  update();
}
// Redraw only what changed, so a button is never replaced while it is being pressed.
const put = (q, html) => { const e = $(q); if (e.dataset.was !== html) { e.dataset.was = html; e.innerHTML = html; } };
function update() {
  cancelAnimationFrame(raf); if (view !== 'edit') return; const D = sheet.data, T = sheet.type;
  if (T === 'daily') {
    const had = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.w;
    put('#chips', S.DAYS.map((_, i) => S.addDays(dayWeek, i)).map(w => `<label><input type="radio" name="sday" data-w="${w}" aria-label="${S.dayName(w)}, ${S.fmtUS(w)}" ${w === D.start ? 'checked' : ''}><b>${S.dayName(w).slice(0, 3)}</b><span>${+w.slice(5, 7)}/${+w.slice(8)}</span></label>`).join('')); if (had) { const e = $(`#chips [data-w="${had}"]`); if (e) e.focus({ preventScroll: true }); }
    $('#wkof').textContent = `Week of ${S.fmtUS(dayWeek)} to ${S.fmtUS(S.addDays(dayWeek, 6))}`; $('#picked').innerHTML = D.start ? `Service day worked: <b>${S.dayName(D.start)}, ${S.fmtUS(D.start)}</b>` : 'No day chosen yet.'; $('#picked').classList.toggle('ok', !!D.start);
  } else if ($('#chips')) { const had = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.d; put('#chips', S.DAYS.map((_, i) => i).filter(i => i < S.slots(T, D)).map(i => { const w = S.dateOf(T, D, i); return `<label><input type="checkbox" data-d="${i}" ${D.days[i].on ? 'checked' : ''}><b>${S.dayName(w).slice(0, 3)}</b><span>${+w.slice(5, 7)}/${+w.slice(8)}</span></label>`; }).join('') || '<p class="note">Choose the week dates first.</p>'); if (had) { const e = $(`#chips [data-d="${had}"]`); if (e) e.focus({ preventScroll: true }); } }
  if (!office()) put('#sigs', sigBoxes());
  if (openDay >= 0 && D.days[openDay].on) D.days[openDay].shifts.forEach((s, k) => { const e = $((once ? '#dhr' : '#hr') + k); if (e) e.textContent = S.dur(S.shiftMin(S.dateOf(T, D, openDay) || '2026-01-05', s)); });
  if (once) same.shifts.forEach((s, k) => { const e = $('#hr' + k); if (e) e.textContent = S.dur(S.shiftMin(S.dateOf(T, D, S.worked(D)[0] ?? 0) || '2026-01-05', s)); });
  if (T === 'weekly') S.worked(D).forEach(i => { $('#ds' + i).innerHTML = `${once && !noTimes(D.days[i]) ? `<span class="sm mid">${D.days[i].shifts.map(S.shiftText).join(', ')}${follows(i) ? '' : ' (changed)'}</span>` : ''}<b class="num">${S.dur(S.dayMin(T, D, i))}</b>${filled(i) ? (D.days[i].cgSig && D.days[i].clSig ? '<span class="tag ok">Signed</span>' : '<span class="tag">Ready to sign</span>') : '<span class="tag warn">Not finished</span>'}`; });
  const t = S.totalMin(T, D); $('#total').textContent = S.dur(t);
  const w = $('#wk'); if (w) w.textContent = `The week’s notes share one page: ${S.weekText(D)} of ${S.MAX.week} characters used.`;
  $('#live').innerHTML = paper(printed()); errors();
}
// While correcting, the copy shows how the corrected timesheet will print.
const printed = () => (split() ? { ...sheet, type: 'daily', data: S.oneDay(sheet.data, Math.max(openDay >= 0 && sheet.data.days[openDay].on ? openDay : S.worked(sheet.data)[0] ?? 0, 0)) } : sheet.add ? { ...sheet, entered: { by: user.name, at: new Date(nowMs()).toISOString(), reason: sheet.reason } } : office() ? { ...sheet, office: S.changes(sheet.type, sheet.before, sheet.data).length ? { by: user.name, at: new Date(nowMs()).toISOString() } : sheet.office } : sheet);
let raf; const refresh = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
const TIME = /^(in|out|brk)\d$/, box = x => once && x.day !== null && (/^(tasks|other|notes)$/.test(x.field) || (TIME.test(x.field) && follows(x.day))); // is this answered in the fill-in-once box?
function errors() {
  const p = probs(); main.querySelectorAll('.err').forEach(e => { e.hidden = true; }); main.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
  if (tried) p.forEach(x => { if (!box(x) && x.day !== null && x.day !== openDay) return; const F = once && !box(x) && TIME.test(x.field) ? 'd' + x.field : x.field; x = { ...x, field: F }; const e = $('#e-' + x.field); if (e && e.hidden) { e.textContent = x.msg; e.hidden = false; const c = $('#' + x.field) || $('#s-' + x.field); if (c) { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', e.id); } } });
  // One line per missing signer, not one per day.
  const same = (x, y) => x.day !== null && y.day !== null && x.field === y.field && (/Sig$/.test(x.field) || (box(x) && box(y) && x.msg === y.msg)), few = p.filter((x, i) => p.findIndex(y => y === x || same(x, y)) === i).map(x => { const n = p.filter(y => same(x, y)).length; return n > 1 ? { ...x, many: true, msg: /Sig$/.test(x.field) ? `${x.msg.replace(' for this day', '')} for ${n} days` : `${x.msg} (all ${n} days)` } : x; });
  $('#left').innerHTML = !p.length ? `<p class="note ok"><b>Everything is complete.</b> Ready to ${office() ? 'save' : H.local ? 'finish' : 'submit'}.</p>` : tried ? `<div class="note bad"><b>Please complete ${few.length === 1 ? 'this item' : `these ${few.length} items`} before ${office() ? 'saving' : H.local ? 'finishing' : 'submitting'}</b><ul class="todo">${few.map(x => `<li><button class="link" data-a="jump" data-v="${box(x) ? '' : x.day ?? ''}|${x.field}">${x.day !== null && !x.many && sheet.type === 'weekly' ? `${S.slotName('weekly', sheet.data, x.day)}, ${S.fmtUS(S.dateOf('weekly', sheet.data, x.day))}: ` : ''}${esc(x.msg)}</button></li>`).join('')}</ul></div>` : '';
}
function jump(d, f) {
  if (d !== null && sheet.type === 'weekly' && openDay !== d && !/Sig$/.test(f)) { openDay = d; body(); }
  const e = (once && d !== null && $('#d' + f)) || $('#' + f) || $('#s-' + f); if (!e) return; e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true });
}
function edited() {
  if (office()) { dirty = true; const e = $('#sigs'); if (e && openDay >= 0) e.innerHTML = daySigs(sheet.type, sheet.data, openDay); return refresh(); }
  if (S.dropStale(sheet.type, sheet.data)) toast('Signed information changed. Each person needs to sign for that again, under Signatures.');
  changed(); refresh();
}
function input(el, type) {
  const D = sheet.data, own = /^d(?=(in|out|nx|brk)\d$)/, m = /^(in|out|nx|brk)(\d)$/.exec(el.id.replace(own, '')), was = JSON.stringify(same && same.shifts), d = once && (el.dataset.t || el.id === 'other' || el.id === 'notes' || (m && !own.test(el.id))) ? same : D.days[Math.max(openDay, 0)] || S.emptyDay(false), ds = el.dataset, flip = (a, v) => { const i = a.indexOf(v); if (el.checked && i < 0) a.push(v); if (!el.checked && i >= 0) a.splice(i, 1); };
  if ((el.type === 'checkbox' || el.tagName === 'SELECT') && type === 'input') return; if (type === 'change' && /^(text|textarea)$/.test(el.type)) return;
  if (el.id === 'once') return setOnce(el.checked);
  if (ds.d) { const n = +ds.d; if (once) D.days[n] = S.emptyDay(false); D.days[n].on = el.checked; spread(); openDay = once ? (openDay === n ? -1 : openDay) : el.checked ? n : openDay === n ? S.worked(D)[0] ?? -1 : openDay; body(); }
  else if (ds.t) { flip(d.tasks, ds.t); if (ds.t === 'other') { $('#ob').hidden = !el.checked; if (el.checked) $('#other').focus(); else d.other = $('#other').value = ''; } }
  else if (ds.c) { flip(d.concerns, ds.c); $('#con').hidden = !d.concerns.length; if (!d.concerns.length) d.concernText = $('#ctext').value = ''; }
  else if (m && m[1] === 'brk') { const n = Math.min(S.MAX.break, Math.max(0, Math.round(+el.value) || 0)), x = d.shifts[+m[2]]; if (n) x.brk = n; else delete x.brk; if (type === 'change') el.value = n || ''; }
  else if (m) d.shifts[+m[2]][m[1] === 'nx' ? 'next' : m[1]] = m[1] === 'nx' ? el.checked : el.value;
  else if (el.id === 'other' || el.id === 'notes') d[el.id] = el.value; else if (el.id === 'ctext') d.concernText = el.value;
  else if (el.id === 'comments') D.comments = el.value;
  else if (el.id === 'why') sheet.reason = el.value;
  else if (el.id === 'caregiver') D.caregiver = el.value;
  else if (el.id === 'client') D.client = el.value;
  else if (el.id === 'slot') { const n = +el.value; [D.days[openDay], D.days[n]] = [D.days[n], D.days[openDay]]; openDay = n; spread(); body(); }
  else if (ds.w) return setDay(ds.w);
  else if (el.id === 'date' && sheet.type === 'daily') { D.start = el.value; if (D.start && +D.start.slice(0, 4) >= 2000) dayWeek = S.weekOf(D.start); }
  else if (el.id === 'date' || el.id === 'end') {
    D[el.id === 'date' ? 'start' : 'end'] = el.value; if (type === 'input') return; if (el.id === 'date' && D.start) D.end = $('#end').value = S.addDays(D.start, 6);
    D.days.forEach((x, i) => { if (x.on && i >= S.slots('weekly', D)) x.on = false; }); if (!(D.days[openDay] || {}).on) openDay = S.worked(D)[0] ?? -1; body();
  }
  else return;
  if (d === same) spread(was); edited();
}
function preview() { const s = printed(), fix = s.office && !s.entered; dlg.innerHTML = `<div class="row sp"><h2>${fix ? 'Hours for payroll' : 'Preview'}</h2><button class="btn" id="px">Close</button></div>${fix ? '<p class="note">For the office and payroll only. The PDF stays the original timesheet, exactly as it was signed.</p>' : '<br>'}${paper(fix ? { ...s, data: S.unsigned(s.data) } : s)}`; dlg.classList.add('wideD'); dlg.showModal(); $('#px').onclick = () => dlg.close(); }
dlg.addEventListener('close', () => dlg.classList.remove('wideD'));

// ---- signature pad ----
function trySign(f, quick) {
  const p = probs().filter(x => !/Sig$/.test(x.field)), head = p.find(x => x.day === null), ready = S.worked(sheet.data).filter(filled);
  if (head || !ready.length) { const x = head || p[0]; tried = true; errors(); jump(box(x) ? null : x.day, x.field); return toast(`Before signing: ${x.msg}.`); }
  if (quick) return signMore(f, ready.filter(i => !sheet.data.days[i][f])); signDialog(f, ready);
}
// What is being signed for: every day, with its times, hours and tasks.
const signList = (days, field) => { const T = sheet.type, D = sheet.data, old = days.filter(i => S.late(S.dateOf(T, D, i), nowMs()));
  return `<details class="sl" ${days.length < 3 ? 'open' : ''}><summary><b>${plural(days.length, 'day')}: ${days.map(dayShort).join(', ')}</b><span class="link">See times and tasks</span></summary><ul class="slist">${days.map(i => { const d = D.days[i], w = S.dateOf(T, D, i); return `<li><b>${S.dayName(w)}, ${S.fmtUS(w)}</b>: ${d.shifts.map(S.shiftText).join(', ')}, ${S.dur(S.dayMin(T, D, i))}<br><span class="sm mid">${d.tasks.map(t => esc(t === 'other' ? d.other : S.TASK_NAME[t])).join('; ')}</span></li>`; }).join('')}</ul></details>${old.length ? `<p class="note warn"><b>Late signature:</b> ${old.length === days.length ? (days.length > 1 ? 'these days' : 'this day') : old.map(dayShort).join(', ')} ended more than 3 business days ago. Tell the office: 216-290-6800.</p>` : ''}${field === 'clSig' ? '<p class="sm"><b>You must hand the device directly to the client or their authorized representative to sign personally.</b> Nobody else may sign for them.</p>' : ''}`; };
const signDays = (field, days) => { const D = sheet.data, x = D[field], at = new Date(nowMs()).toISOString(); days.forEach(i => { D.days[i][field] = { h: S.dayKey(sheet.type, D, i), role: x.role, by: x.by, at }; }); };
function signMore(field, days) { // the signature is already given: this person signs electronically for the days listed
  const x = sheet.data[field]; if (!days.length) return;
  dlg.innerHTML = `<form method="dialog"><h2>Sign for ${plural(days.length, 'day')}</h2><p>I am <b>${signer(x)}</b>. I checked these days, and the services listed were provided.</p>${signList(days, field)}<div class="row"><button type="button" class="btn" id="an">Cancel</button><button type="button" class="btn go" id="ay">Sign for ${days.length === 1 ? 'this day' : `these ${days.length} days`}</button></div></form>`; dlg.showModal();
  $('#an').onclick = () => dlg.close(); $('#ay').onclick = () => { signDays(field, days); dlg.close(); changed(); update(); };
}
function signDialog(field, days) {
  const D = sheet.data, had = D[field], client = field === 'clSig', lines = []; let typed = !!(had && had.typed), cur = null;
  dlg.innerHTML = `<form method="dialog" class="signd"><h2>${client ? 'Client' : 'HHA / Caregiver'} signature</h2><p>${S.STATEMENT} You are signing for:</p>${signList(days, field)}
    ${client ? `<label class="f">Who is signing?<select id="sw"><option value="client">${esc(D.client)} (client)</option><option value="representative" ${had && had.role === 'representative' ? 'selected' : ''}>Authorized representative</option></select></label><label class="f" id="sr" hidden>Representative’s full name ${req}<input id="st" maxlength="${S.MAX.name}" value="${had && had.role === 'representative' ? esc(had.by) : ''}"></label>` : ''}
    <div class="dtab" role="group" aria-label="How to sign"><button type="button" id="md">Draw signature</button><button type="button" id="mt">Type signature</button></div>
    <div id="dw"><div class="pad"><canvas aria-label="Sign here with a finger, pen or mouse"></canvas></div><div class="row sp"><p class="mid sm">Sign with a finger, pen or mouse. Turn a phone sideways for more room.</p><button type="button" class="btn sm" id="sc">Clear and redraw</button></div></div>
    <div id="tw" class="stack" hidden><label class="f">Type your full legal name ${req}<input id="ty" maxlength="${S.MAX.name}" autocomplete="off" autocapitalize="words" spellcheck="false"></label><div class="typed" id="tp" aria-live="polite"></div><div class="row sp"><p class="mid sm">Typing your full legal name here is your electronic signature.</p><button type="button" class="btn sm" id="tc">Clear and retype</button></div></div>
    <p class="mid">Printed name: <b id="pn"></b></p><p class="note bad" id="se" role="alert" hidden></p>
    <div class="row end stick"><button type="button" class="btn" id="sx">Cancel</button><button type="button" class="btn go" id="so">Accept signature</button></div></form>`;
  dlg.classList.add('wideD'); dlg.showModal(); if (document.fonts) document.fonts.load('40px "Whisper"').catch(() => {});
  const cv = dlg.querySelector('canvas'), g = cv.getContext('2d'), sel = $('#sw'), role = () => (sel ? sel.value : 'caregiver'), by = () => (role() === 'representative' ? $('#st').value.trim() : (client ? D.client : D.caregiver).trim());
  // Units are thousandths of the pad's longer side. If the pad changes shape (a phone turned sideways), the drawing shrinks to stay in view.
  const most = n => Math.max(1, ...lines.flatMap(l => l.filter((_, q) => q % 2 === n))), unit = () => Math.min(Math.max(cv.clientWidth, cv.clientHeight) / 1000, ...(lines.length ? [cv.clientWidth / most(0), cv.clientHeight / most(1)] : []));
  const paint = () => { const w = cv.clientWidth, r = devicePixelRatio || 1; if (!w) return; cv.width = w * r; cv.height = cv.clientHeight * r; const k = unit() * r; g.lineWidth = Math.max(2.5 * r, 6 * k); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#10296b'; g.lineWidth /= k; g.setTransform(k, 0, 0, k, 0, 0); g.stroke(new Path2D(S.inkPath(lines))); };
  let k0 = 1; const pt = e => { const b = cv.getBoundingClientRect(), f = (v, m) => Math.max(0, Math.min(1000, Math.round(Math.max(0, Math.min(m, v)) / k0))); return [f(e.clientX - b.left, b.width), f(e.clientY - b.top, b.height)]; };
  cv.onpointerdown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} k0 = unit(); cur = pt(e); lines.push(cur); };
  cv.onpointermove = e => { if (!cur) return; for (const p of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const [x, y] = pt(p), n = cur.length; if (Math.abs(x - cur[n - 2]) + Math.abs(y - cur[n - 1]) > 3) cur.push(x, y); } paint(); };
  cv.onpointerup = cv.onpointercancel = () => { if (cur && cur.length === 2) { cur.push(cur[0] + 1, cur[1]); paint(); } cur = null; }; // a tap is a dot
  const ro = new ResizeObserver(paint); ro.observe(cv);
  const show2 = () => { $('#dw').hidden = typed; $('#tw').hidden = !typed; $('#md').setAttribute('aria-pressed', !typed); $('#mt').setAttribute('aria-pressed', typed); if (sel) $('#sr').hidden = sel.value === 'client'; $('#pn').textContent = by() || 'Enter the representative’s name'; $('#se').hidden = true; let v = $('#ty').value.trim(); if (S.nameKey(v) === S.nameKey(by())) v = by(); $('#tp').innerHTML = v ? ink({ typed: true, by: v }) : '<span class="mid">Your signature appears here</span>'; if (!typed) paint(); };
  $('#md').onclick = () => { typed = false; show2(); cv.scrollIntoView({ block: 'center' }); }; $('#mt').onclick = () => { typed = true; show2(); $('#ty').focus(); }; $('#ty').oninput = show2; if (sel) { sel.onchange = show2; $('#st').oninput = show2; } show2();
  $('#sc').onclick = () => { lines.length = 0; paint(); $('#se').hidden = true; }; $('#tc').onclick = () => { $('#ty').value = ''; show2(); $('#ty').focus(); };
  const close = () => { ro.disconnect(); dlg.close(); }; $('#sx').onclick = close; dlg.oncancel = () => ro.disconnect();
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); $('#so').click(); };
  $('#so').onclick = () => {
    const name = by(), bad = m => { $('#se').textContent = m; $('#se').hidden = false; $('#se').scrollIntoView({ block: 'nearest' }); }, good = lines.filter(l => l.length >= 4);
    if (!name) return bad('Enter the representative’s name.');
    if (typed && S.nameKey($('#ty').value) !== S.nameKey(name)) return bad(`Type the full name exactly as printed: ${name}`);
    const size = good.reduce((n, l) => n + l.length / 2, 0); if (!typed && size < 8) return bad('Please sign in the box.'); if (!typed && size > S.MAX.points) return bad('That signature is too long to save. Please clear it and sign once.');
    D[field] = { role: role(), by: name, who: client ? D.client.trim() : D.caregiver.trim(), ...(typed ? { typed: true } : { s: good }), at: new Date(nowMs()).toISOString() }; D.days.forEach(d => { d[field] = null; }); signDays(field, days);
    close(); changed(); update();
  };
}
// The office adds a finished timesheet to one client's folder.
async function saveNew(btn, sure) {
  const p = probs(), id = sheet.add; tried = true; if (p.length) { errors(); return $('#left').scrollIntoView({ block: 'center' }); }
  if (!sheet.reason.trim()) { $('#why').focus(); return toast('Say why the office is adding this timesheet.'); }
  if (btn.disabled) return; btn.disabled = true; main.inert = true;
  try { const x = await api('POST', `/office/folders/${id}/timesheets`, { type: sheet.type, data: sheet.data, reason: sheet.reason, sure: !!sure }); dirty = false; leave = null; history.replaceState(null, '', '#office-rec-' + x.id); await route(); toast(`Saved in ${x.data.client}’s folder. The PDF is ready.`); }
  catch (e) {
    if (view !== 'edit') return; main.inert = false;
    if (e.clash && !e.clash.twin) return ask('Is this a different visit?', `${esc(e.message)} Save this one too only if both caregivers really worked.`, 'Yes, save this one too', () => { btn.disabled = false; return saveNew(btn, true); });
    $('#left').innerHTML = `<div class="note bad" role="alert"><b>${esc(e.message)}</b>${e.clash ? `<br><button class="btn sm" data-a="open2" data-v="${e.clash.id}">Open that timesheet</button>` : ''}</div>`; $('#left').scrollIntoView({ block: 'center' });
  } finally { main.inert = false; btn.disabled = false; }
}
function addSheet(id, type) {
  const f = F(id); if (!f || f.kind !== 'client') return go('#office-clients');
  sheet = { type, status: 'office', add: id, version: 0, data: { ...S.empty(type, type === 'weekly' ? S.weekOf(today()) : ''), client: f.name }, reason: '' }; startEdit();
}
async function saveFix(btn) {
  const p = probs(); tried = true; if (p.length) { errors(); return $('#left').scrollIntoView({ block: 'center' }); }
  if (btn.disabled) return; btn.disabled = true; main.inert = true;
  try { const x = await api('POST', `/office/subs/${sheet.sub}/correct`, { data: sheet.data }); dirty = false; leave = null; go('#office-rec-' + x.id); toast('Correction saved. The PDF is still the signed original.'); }
  catch (e) { if (view === 'edit') { $('#left').innerHTML = `<p class="note bad" role="alert"><b>${esc(e.message)}</b></p>`; $('#left').scrollIntoView({ block: 'center' }); } }
  finally { main.inert = false; btn.disabled = false; }
}
function correct(s) {
  if (s.status === 'replaced') return go('#office-rec-' + s.id);
  sheet = { type: s.type, status: 'office', version: s.version, no: s.no, sub: s.id, data: s.data, before: JSON.parse(JSON.stringify(s.data)), office: s.office, entered: s.entered, signed: JSON.parse(JSON.stringify(s.signed || s.data)), reason: '' }; startEdit();
}
async function submit(btn) {
  const p = probs(); tried = true; if (p.length) { errors(); $('#left').scrollIntoView({ block: 'center' }); return; }
  if (btn.disabled) return; btn.disabled = true; btn.textContent = H.local ? 'Making your PDF…' : 'Submitting…'; clearTimeout(timer); main.inert = true; dirty = true;
  try { await saving; if (!sheet.id && !(await save())) throw new Error('Not submitted. Check your connection and try again. Your work is still here.'); const key = sheet.key; sheet = { ...(await api('POST', `/sheets/${sheet.id}/submit`, { rev: sheet.rev, data: sheet.data }, key)), key }; if (kindOf !== 'fix' && !H.local) store(null); leave = null; dirty = false; main.inert = false; sentView(true); }
  catch (e) { dirty = false; main.inert = false; btn.textContent = SUBMIT; btn.disabled = false; $('#left').innerHTML = `<p class="note bad" role="alert"><b>${esc(e.message)}</b></p>`; $('#left').scrollIntoView({ block: 'center' }); }
}
// One Daily Timesheet per day, filed one after another. A day that is filed leaves the form, so trying again never sends it twice.
async function submitDays(btn) {
  const p = probs(); tried = true; if (p.length) { errors(); $('#left').scrollIntoView({ block: 'center' }); return; }
  if (btn.disabled) return; btn.disabled = true; clearTimeout(timer); main.inert = true; dirty = true; const made = sheet.made || [], total = S.worked(sheet.data).length + made.length;
  try {
    await saving; if (!sheet.id && !(await save())) throw new Error('Not submitted. Check your connection and try again. Your work is still here.');
    for (let i; (i = S.worked(sheet.data)[0]) !== undefined;) { btn.textContent = `${H.local ? 'Making' : 'Submitting'} ${made.length + 1} of ${total}…`; const x = await api('POST', `/sheets/${sheet.id}/split`, { rev: sheet.rev, data: sheet.data, day: i }, sheet.key); made.push(x.sheet); sheet.made = made; sheet.rev = x.rev; sheet.data.days[i] = S.emptyDay(false); }
    store(H.local ? made.map(x => ({ id: x.id, key: x.key })) : null); leave = null; dirty = false; main.inert = false; madeView(made);
  } catch (e) { dirty = false; main.inert = false; openDay = once ? -1 : S.worked(sheet.data)[0] ?? -1; body(); btn.textContent = SUBMIT; btn.disabled = false; $('#left').innerHTML = `<p class="note bad" role="alert"><b>${made.length ? `${plural(made.length, 'day')} submitted. The days still shown were not. ` : ''}${esc(e.message)}</b></p>`; $('#left').scrollIntoView({ block: 'center' }); }
}
function madeView(made) {
  view = 'sent'; leave = null; const D = made[0].data, nm = x => S.fileName({ type: 'daily', version: x.version, data: x.data }), wait = made.some(x => x.mail && x.mail.status !== 'sent');
  show(`<div class="stack"><div class="done"><svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="46" fill="#168a5b"/><path d="M26 47l14 14 27-29" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><h1>${H.local ? 'Your PDFs are ready' : `${plural(made.length, 'Daily Timesheet')} submitted`}</h1>${H.local ? '' : TEXTIT(made.length)}<p>Thank you, ${esc(D.caregiver.trim().split(' ')[0])}. For client <b>${esc(D.client)}</b>.</p></div>
    ${H.local ? `<div class="note warn" id="notsent"><b>They have not been sent to the office.</b> ${TAKE}</div>` : `<p class="note ${wait ? 'warn' : 'ok'}">${wait ? 'Saved and filed for the office. Some emails are still waiting and will go out by themselves. You do not need to submit again.' : 'Saved, filed, and emailed to the office.'}</p>`}
    <ul class="made">${made.map((x, i) => `<li><span><b>${S.dayName(x.data.start)}, ${S.fmtUS(x.data.start)}</b><br><span class="sm mid">${S.dur(S.totalMin('daily', x.data))}, ID ${x.no}</span></span><span class="row"><button class="btn sm" data-a="dl" data-v="${i}">Download PDF</button>${H.local ? `<button class="btn sm" data-a="open" data-v="${i}">Open to print</button>` : ''}</span></li>`).join('')}</ul>
    ${H.local ? '<button class="btn" data-a="fin">Finish and erase from this website</button><p class="sm mid">On a shared phone or computer, also delete the downloaded PDFs after you print them.</p>' : '<button class="btn" data-a="again">Start a new timesheet</button><button class="btn" data-a="home">Finish</button><p class="note">Need to change something? Call the office at 216-290-6800. They can send you a link to correct it.</p>'}</div>`,
  { home, again: () => { sheet = null; if (location.hash === '#daily') route(); else go('#daily'); }, dl: (i, b) => busy(b, async () => H.myPdf(made[i], nm(made[i]))), open: i => H.openPdf(made[i]), fin: () => { const done = async () => { for (const x of made) await api('DELETE', '/sheets/' + x.id, null, x.key); store(null); go('#timesheets'); toast('Erased from this website.'); }; return made.every(x => H.took(x)) ? done() : ask('Finish without every PDF?', 'You have not downloaded or opened all of them. They will be erased and cannot be brought back.', 'Erase them', done); } }); top();
}
const TEXTIT = n => `<p class="note"><b>Download the ${n > 1 ? 'PDFs' : 'PDF'} and text ${n > 1 ? 'them' : 'it'} to the office phone at <a class="num" href="sms:+12167278893">216-727-8893</a>.</b></p>`;
const step = (ok, t) => `<li class="${ok ? 'y' : ''}">${t}</li>`;
const steps = m => step(1, 'Saved securely and filed for the office') + step(1, 'PDF created') + (m && m.status === 'sent' ? step(1, H.demo ? 'Emailed to the office (demo: see “Office email” in the yellow bar)' : 'Emailed to the office') : step(0, 'Email to the office is pending. Your timesheet is safe and the system will keep trying. You do not need to submit again.'));
function sentView() {
  view = 'sent'; leave = null; const s = sheet, D = s.data, rec = { type: s.type, version: s.version, data: D };
  if (H.local) { show(`<div class="stack"><div class="done"><svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="46" fill="#168a5b"/><path d="M26 47l14 14 27-29" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><h1>Your PDF is ready</h1><p>Thank you, ${esc(D.caregiver.trim().split(' ')[0])}. Form ID <b class="num">${s.no}</b>.</p></div>
    <div class="note warn" id="notsent"><b>It has not been sent to the office.</b> ${TAKE}</div>
    <div class="two"><div>${paper(s)}</div><div class="stack"><button class="btn go" data-a="dl">Download PDF</button><button class="btn" data-a="open">Open to print</button><dl><dt>Type</dt><dd>${s.type === 'weekly' ? 'Weekly' : 'Daily'} timesheet</dd><dt>Client</dt><dd>${esc(D.client)}</dd><dt>${s.type === 'weekly' ? 'Week' : 'Service date'}</dt><dd>${S.datesText(s.type, D)}</dd><dt>Total</dt><dd class="num">${S.totalText(S.totalMin(s.type, D))}</dd></dl><button class="btn" data-a="fin">Finish and erase from this website</button><p class="sm mid">On a shared phone or computer, also delete the downloaded PDF after you print it.</p></div></div></div>`,
    { home, dl: (_, b) => busy(b, async () => H.myPdf(s, S.fileName(rec))), open: () => H.openPdf(s), fin: () => { const done = async () => { await api('DELETE', '/sheets/' + s.id, null, s.key); store(null); go('#timesheets'); toast('Erased from this website.'); }; return H.took(s) ? done() : ask('Finish without the PDF?', 'You have not downloaded or opened the PDF. It will be erased and cannot be brought back.', 'Erase it', done); } }); return top(); }
  show(`<div class="stack"><div class="done"><svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="46" fill="#168a5b"/><path d="M26 47l14 14 27-29" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><h1>Timesheet submitted</h1>${TEXTIT(1)}<p>Thank you, ${esc(D.caregiver.trim().split(' ')[0])}. Your submission ID is <b class="num">${s.no}</b>.</p><ul class="steps" id="steps">${steps(s.mail)}</ul></div>
    <div class="two"><div>${paper(s)}</div><div class="stack"><dl><dt>Type</dt><dd>${s.type === 'weekly' ? 'Weekly' : 'Daily'} timesheet</dd><dt>Client</dt><dd>${esc(D.client)}</dd><dt>${s.type === 'weekly' ? 'Week' : 'Service date'}</dt><dd>${S.datesText(s.type, D)}</dd><dt>Total</dt><dd class="num">${S.totalText(S.totalMin(s.type, D))}</dd><dt>Submitted</dt><dd>${S.fmtStamp(s.submittedAt)}</dd></dl>
    <button class="btn go" data-a="dl">Download PDF</button><p class="sm mid">Your copy is available for 30 minutes on this device.</p>${kindOf === 'fix' ? '' : '<button class="btn" data-a="again">Start a new timesheet</button>'}<button class="btn" data-a="home">Finish</button><p class="note">Need to change something? Call the office at 216-290-6800. They can send you a link to correct it.</p></div></div></div>`,
  { home, again: () => go('#' + s.type), dl: (_, b) => busy(b, async () => H.myPdf(s, S.fileName(rec))) }); top();
  if (s.mail.status !== 'sent' && !H.demo) setTimeout(async () => { try { const n = await api('GET', '/sheets/' + s.id, null, s.key); if (view === 'sent' && $('#steps')) $('#steps').innerHTML = steps(n.mail); } catch {} }, 8000);
}

// ---- office portal ----
let data = null, filt = {}, shown = [];
const SECTIONS = [['', 'Dashboard', 'home'], ['clients', 'Clients', 'folder'], ['caregivers', 'Caregivers', 'people'], ['payroll', 'PAYROLL', 'pay'], ['all', 'All Submissions', 'list'], ['tracker', 'Submitted & Missing', 'list'], ['search', 'Search Client Timesheets', 'find'], ['bin', 'Recycle Bin', 'trash']];
// "Sent" means the email service accepted it. "Delivered" appears only if that service confirms it reached the mailbox.
const MAIL = { sent: ['Sent', 'ok'], delivered: ['Delivered', 'ok'], pending: ['Pending', 'warn'], failed: ['Failed', 'bad'] };
const mailTag = m => `<span class="tag ${MAIL[m.status][1]}">Email ${MAIL[m.status][0].toLowerCase()}</span>`;
// Lists run by last name; Jr., Sr. and the like do not count as one.
const lastFirst = n => { const w = S.nameKey(n).split(' '); while (w.length > 1 && /^(jr|sr|ii|iii|iv)\.?$/.test(w[w.length - 1].replace(',', ''))) w.pop(); return `${w.pop()} ${w.join(' ')}`; }, byLast = (a, b) => lastFirst(a.name).localeCompare(lastFirst(b.name));
const live = () => data.records.filter(r => r.status !== 'replaced');
const F = id => data.folders.find(x => x.id === id), inF = id => data.records.filter(r => r.clientId === id), kids = id => data.folders.filter(f => (f.parent || null) === (id || null)).sort((a, b) => (b.kind === 'unknown') - (a.kind === 'unknown') || a.name.localeCompare(b.name));
// Active or Inactive. The choice saves at once, and nothing but the status changes.
const OFF = '<span class="tag off">Inactive</span>', pickStatus = (k, x) => `<select class="stsel ${x.inactiveAt ? 'offs' : ''}" data-st="${k}" data-id="${x.id}" aria-label="Status of ${esc(x.name)}"><option value="1">Active</option><option value="" ${x.inactiveAt ? 'selected' : ''}>Inactive</option></select>`, since = x => (x.inactiveAt ? `<span class="sm mid">Inactive since ${S.fmtUS(S.local(Date.parse(x.inactiveAt)).date)}</span>` : '');
const setStatus = async (el, again) => {
  const k = el.dataset.st, id = el.dataset.id, x = (k === 'client' ? data.folders : data.caregivers).find(z => z.id === id), on = !!el.value, undo = () => { el.value = x.inactiveAt ? '' : '1'; }; el.blur(); if (!ready()) return undo(); el.disabled = true;
  try { data = clock(await api('PUT', '/office/status', { kind: k, id, active: on })); again(); toast(`${x.name} is now ${on ? 'Active' : 'Inactive. All records are kept'}.`); } catch (e) { undo(); el.disabled = false; toast(e.message); }
};
const VIEWS = [['', 'Active'], ['off', 'Inactive'], ['all', 'All']], inView = (x, v) => v === 'all' || (v === 'off') === !!x.inactiveAt, viewBar = (l, v, what) => `<div class="tabs stv" role="group" aria-label="Show ${what}">${VIEWS.map(([k, n]) => `<button data-a="view" data-v="${k}" ${k === (v || '') ? 'aria-current="true"' : ''}>${n} <span class="ct">${l.filter(x => inView(x, k)).length}</span></button>`).join('')}</div>`;
const elsewhere = (l, v, what) => { const n = l.filter(x => !inView(x, v)).length; return n ? ` ${plural(n, 'match').replace(/chs$/, 'ches')} under ${v === 'off' ? 'Active' : 'Inactive'}. <button class="link" data-a="view" data-v="all">Show all ${what}</button>` : ''; };
const deep = id => inF(id).length + kids(id).reduce((n, f) => n + deep(f.id), 0), trail = f => (f.parent ? trail(F(f.parent)) + ' / ' : '') + f.name;
const folders = () => data.folders.filter(f => f.kind === 'client').map(f => { const l = inF(f.id); return { ...f, all: l, list: l.filter(r => r.status !== 'replaced') }; }).sort(byLast);
const unknown = () => { const u = data.folders.find(f => f.kind === 'unknown'); return { ...u, all: inF(u.id) }; };
const sum = l => l.reduce((n, r) => n + r.minutes, 0), byDate = (a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : a.submittedAt < b.submittedAt ? 1 : -1);
const kind = r => (r.type === 'weekly' ? 'Weekly' : 'Daily');
const td = (l, v, c = '') => `<td data-l="${l}" ${c && `class="${c}"`}>${v}</td>`;
const flags = r => `${r.concern ? '<span class="tag bad">Concern</span>' : ''}${r.overlap ? '<span class="tag warn">Overlapping hours</span>' : ''}${r.entered ? '<span class="tag">Entered by office</span>' : ''}`;
const time = t => (t ? S.fmtTime(t) : '');
const COL = {
  client: ['Client', r => esc(r.client)], caregiver: ['Caregiver', r => esc(r.caregiver)], type: ['Type', kind], dates: ['Service dates', r => r.dates], week: ['Week covered', r => `${S.fmtUS(r.start)} to ${S.fmtUS(r.end)}`], date: ['Date worked', r => `${S.dayName(r.start)}, ${S.fmtUS(r.start)}`],
  in: ['Clock in', r => time(r.in), 'num'], out: ['Clock out', r => time(r.out) + (r.shifts > 1 ? `<br><span class="sm mid">${r.shifts} shifts</span>` : ''), 'num'], hours: ['Hours', r => `<b>${S.dur(r.minutes)}</b>`, 'num'], sub: ['Submitted', r => S.fmtStamp(r.submittedAt), 'sm'], status: ['Status', r => `<span class="tags">${tag(r.status)}${mailTag(r.mail)}${flags(r)}</span>`],
  del: ['Delete', r => (r.status === 'replaced' ? '' : DELB('del', r.id, `${r.client}, ${r.dates}`))],
  pdf: ['PDF', r => `<span class="acts"><button class="link" data-a="pdf" data-v="${r.id}" aria-label="View or print the PDF for ${esc(r.client)}, ${r.dates}">View / Print</button><button class="link" data-a="dl" data-v="${r.id}" aria-label="Download the PDF for ${esc(r.client)}, ${r.dates}">Download</button></span>`]
};
const grid = (l, keys, none = 'No timesheets here yet.') => { keys = keys.split(' '); return l.length ? `<table class="grid"><thead><tr>${keys.map(k => `<th>${COL[k][0]}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr data-a="open" data-v="${r.id}">${keys.map((k, i) => td(COL[k][0], i ? COL[k][1](r) : `<button class="link">${COL[k][1](r)}</button>`, COL[k][2])).join('')}</tr>`).join('')}</tbody></table>` : `<p class="note">${none}</p>`; };
const ALLCOLS = 'client caregiver type dates hours sub status pdf', table = l => grid(l, ALLCOLS), LISTCOLS = ALLCOLS + ' del';
const nameOf = r => S.fileName({ type: r.type, version: r.version, data: { client: r.client, caregiver: r.caregiver, start: r.start, end: r.end } });
const openPdf = (id, b, dl) => busy(b, () => { let r = data.records.find(x => x.id === id); if (r.corrected && !r.entered) r = data.records.filter(x => x.sheetId === r.sheetId && !x.corrected && !x.entered).sort((x, y) => y.version - x.version)[0] || r; id = r.id; return H.pdf(id, nameOf(r), dl); });
const DELB = (a, id, n) => `<button class="link del" data-a="${a}" data-v="${id}" aria-label="Delete ${esc(n)}">Delete</button>`;
const rowActs = { open: id => go('#office-rec-' + id), pdf: (id, b) => openPdf(id, b), dl: (id, b) => openPdf(id, b, true) };
// The pages and the server are updated separately. Buttons that need a newer server say so instead of failing.
const behind = () => !(data.can >= 2), ready = () => { if (behind()) toast('Not possible yet: the server needs its update first. See the red note at the top of this page.'); return !behind(); };
function shell(on, html, a, inp) {
  view = 'office'; drawn = data.pulse; if (behind()) html = `<div class="note bad" id="behind"><b>The server needs its update.</b> Delete, Recycle Bin, Active/Inactive, and removing a name from payroll do not work until then. In Google Cloud Shell, run: <code>cd ~/hts && git pull && bash google-cloud/setup.sh</code> Then refresh this page.</div>${html}`; const badge = { clients: unknown().all.length };
  show(`<div class="office"><nav class="menu" aria-label="Office portal">${SECTIONS.map(([k, n, ic]) => `<button data-a="sec" data-v="${k}" ${k === on ? 'aria-current="page"' : ''}>${ICON[ic]}<span>${n}</span>${badge[k] ? `<span class="tag warn" title="Waiting in UNKNOWN TIMESHEETS">${badge[k]}</span>` : ''}</button>`).join('')}</nav><div class="pane">${html}</div></div>`,
    { sec: k => { filt = {}; go(k ? '#office-' + k : '#office'); }, ...rowActs, ...a }, inp && ((el, t) => { if (el.type !== 'search' || t !== 'change') return inp(el, t); })); badges(); // a search box already updates while typing; redrawing again when it loses focus would swallow the click that follows
}
const reload = async () => { data = await api('GET', '/office/all'); };
const later = async (b, fn, msg) => busy(b, async () => { await fn(); if (msg) toast(msg); });

const foldCard = (f, a = 'to') => { const l = inF(f.id).filter(r => r.status !== 'replaced'), n = k => l.filter(r => r.type === k).length; return `<button class="fold ${f.kind}" data-a="${a}" data-v="${f.id}">${ICON.folder}<span><b>${esc(f.name)}</b><span class="sm mid">${f.kind === 'custom' ? plural(deep(f.id), 'file') : `${n('weekly')} weekly, ${n('daily')} daily${l.length ? `<br>${S.dur(sum(l))}` : ''}`}</span></span></button>`; };
function dashboard() {
  const f = filt, today2 = today(), pre = { all: ['', ''], today: [today2, today2], week: [S.weekOf(today2), today2], month: [today2.slice(0, 8) + '01', today2] };
  const inR = r => { const d = S.local(Date.parse(r.submittedAt)).date; return (!f.from || d >= f.from) && (!f.to || d <= f.to); };
  const l = live().filter(inR), uniq = g => new Set(l.map(g)).size, pend = data.records.filter(r => inR(r) && r.mail.status === 'pending').length, bad = data.records.filter(r => inR(r) && r.mail.status === 'failed').length;
  const stat = (v, n, go2, c = '') => `<button class="stat ${c}" data-a="sec" data-v="${go2}"><b class="num">${v}</b><span>${n}</span></button>`;
  const wk = S.weekOf(today2), a = S.addDays(wk, -7), b = S.addDays(wk, -14), any = (g, x, y) => g.list.some(r => r.days.some(d => d >= x && d < y));
  const late = live().filter(r => { const c = F(r.clientId), k = data.caregivers.find(x => S.nameKey(x.name) === S.nameKey(r.caregiver)); return r.status === 'submitted' && [c, k].some(x => x && x.inactiveAt && r.submittedAt > x.inactiveAt); });
  const missing = folders().filter(g => !S.idle(g, S.addDays(a, 6)) && any(g, b, a) && !any(g, a, wk)), fix = live().filter(r => r.status === 'returned'), off = data.prefs.alerts ? unsent() : 0, over = live().filter(r => r.overlap && r.status === 'submitted'), con = live().filter(r => r.concern && r.status === 'submitted');
  const item = (n, t, v) => `<li><span>${t}</span>${v}</li>`, recs = q => q.map(r => `<button class="link" data-a="open" data-v="${r.id}">${esc(r.client)}, ${r.dates}</button>`).join(' ');
  const todo = [con.length && item(0, '<b>Concern reported</b>', recs(con)), unknown().all.length && item(0, `<b>${plural(unknown().all.length, 'timesheet')} in UNKNOWN TIMESHEETS</b>`, `<button class="link" data-a="fold" data-v="${unknown().id}">Choose the client</button>`), off && item(0, `<b>${plural(off, 'email')} not sent yet</b>`, '<button class="link" data-a="sec" data-v="email">Open Email Delivery Status</button>'), over.length && item(0, '<b>Same hours on two timesheets</b>', recs(over)), fix.length && item(0, '<b>Waiting for a correction</b>', recs(fix)), late.length && item(0, '<b>New timesheet for someone marked Inactive</b>', recs(late)),
    missing.length && item(0, `<b>No timesheet for last week</b> (${S.fmtDate(a)} to ${S.fmtDate(S.addDays(a, 6))}) <button class="link" data-a="sec" data-v="tracker">See the full list</button>`, missing.map(g => `<button class="link" data-a="fold" data-v="${g.id}">${esc(g.name)}</button>`).join(' ')),
    data.unfinished.length && item(0, '<b>Started, not submitted</b>', data.unfinished.map(u => `<span class="sm">${esc(u.client)} by ${esc(u.caregiver)}${u.dates ? ', ' + u.dates : ''}</span>`).join('<br>'))].filter(Boolean);
  shell('', `<h1>Dashboard</h1><div class="filters"><label class="f">Submitted from<input type="date" id="f-from" value="${f.from || ''}"></label><label class="f">To<input type="date" id="f-to" value="${f.to || ''}"></label><div class="row pre">${[['all', 'All time'], ['today', 'Today'], ['week', 'This week'], ['month', 'This month']].map(([k, n]) => `<button class="btn sm" data-a="pre" data-v="${k}" aria-pressed="${(f.from || '') === pre[k][0] && (f.to || '') === pre[k][1]}">${n}</button>`).join('')}</div></div>
    <div class="stats">${stat(S.dur(sum(l)), 'Total hours submitted', 'all', 'hero')}${stat(new Set(l.filter(r => F(r.clientId).kind === 'client').map(r => r.clientId)).size, 'Clients with timesheets', 'clients')}${stat(uniq(r => S.nameKey(r.caregiver)), 'Caregivers submitting', 'caregivers')}${stat(l.filter(r => r.type === 'weekly').length, 'Weekly Timesheets', 'weekly')}${stat(l.filter(r => r.type === 'daily').length, 'Daily Timesheets', 'daily')}${stat(pend, 'Emails pending', 'email', pend ? 'warn' : '')}${stat(bad, 'Emails failed', 'email', bad ? 'bad' : '')}</div>
    ${todo.length ? `<section class="sec"><h2>Needs attention</h2><ul class="list">${todo.join('')}</ul></section>` : ''}<section class="sec"><div class="row sp"><h2>Active clients</h2><button class="link" data-a="sec" data-v="clients">See all clients</button></div><div class="folds">${unknown().all.length ? foldCard(unknown(), 'fold') : ''}${folders().filter(g => !g.inactiveAt).slice(0, 12).map(g => foldCard(g, 'fold')).join('')}</div></section><section class="sec"><div class="row sp"><h2>Most recent submissions</h2><button class="link" data-a="sec" data-v="all">See all submissions</button></div>${table(l.slice(0, 8))}</section>`,
  { pre: k => { [f.from, f.to] = pre[k]; dashboard(); }, fold: id => go('#office-folder-' + id) }, (el, t) => { if (t === 'change' && /^f-/.test(el.id)) { f[el.id.slice(2)] = el.value; dashboard(); } });
}
// All Submissions, Search and each client's own search are one list with different filters showing. They all read the same records.
const FIELD = { q: ['Name or submission ID', 'search'], client: ['Client name', 'search'], caregiver: ['Caregiver name', 'search'], type: ['Timesheet type', [['', 'Daily and Weekly'], ['daily', 'Daily Timesheet'], ['weekly', 'Weekly Timesheet']]], on: ['Service date', 'date'], from: ['Service dates from', 'date'], to: ['Service dates to', 'date'], wb: ['Week beginning', 'date'], we: ['Week ending', 'date'], sub: ['Submission date', 'date'],
  status: ['Submission status', [['', 'Any status'], ['submitted', 'Submitted'], ['approved', 'Approved'], ['returned', 'Correction requested']]], mail: ['Email', [['', 'Any'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['pending', 'Pending'], ['failed', 'Failed']]] };
const has = (v, q) => S.nameKey(v).includes(S.nameKey(q || ''));
const hit = (r, f) => (!f.type || r.type === f.type) && has(r.client, f.client) && has(r.caregiver, f.caregiver) && (!f.q || has(`${r.client} ${r.caregiver} ${r.no}`, f.q)) && (!f.on || r.days.includes(f.on)) && (!f.from || r.end >= f.from) && (!f.to || r.start <= f.to)
  && (!f.wb || (r.type === 'weekly' ? r.start === f.wb : r.start >= f.wb && r.start <= S.addDays(f.wb, 6))) && (!f.we || (r.type === 'weekly' ? r.end === f.we : r.start <= f.we && r.start >= S.addDays(f.we, -6))) && (!f.sub || S.local(Date.parse(r.submittedAt)).date === f.sub) && (!f.status || r.status === f.status) && (!f.mail || r.mail.status === f.mail);
function finder(keys, base, cols) {
  const f = filt, field = k => { const [n, t] = FIELD[k]; return `<label class="f">${n}${Array.isArray(t) ? `<select id="f-${k}">${t.map(([v, x]) => `<option value="${v}" ${v === (f[k] || '') ? 'selected' : ''}>${x}</option>`).join('')}</select>` : `<input id="f-${k}" type="${t}" value="${esc(f[k])}" autocomplete="off">`}</label>`; };
  const rows = () => { shown = base().filter(r => (f.old || r.status !== 'replaced') && hit(r, f)); $('#rows').innerHTML = `<p class="row sp"><span aria-live="polite"><b>${plural(shown.length, 'timesheet')}</b>, ${S.dur(sum(shown.filter(r => r.status !== 'replaced')))}</span>${user.manager && shown.length ? '<button class="link" data-a="csv">Export this list (CSV)</button>' : ''}</p>${grid(shown, cols, 'No timesheets match. Change or clear the filters.')}`; };
  return { rows, html: `<div class="card2"><div class="filters">${keys.split(' ').map(field).join('')}</div><div class="row sp"><label class="ck"><input type="checkbox" id="f-old" ${f.old ? 'checked' : ''}><span>Include replaced versions</span></label><button class="btn sm" data-a="clear">Clear filters</button></div></div><div id="rows"></div>`,
    acts: { clear: () => { for (const k in f) delete f[k]; main.querySelectorAll('.filters input,.filters select').forEach(e => { e.value = ''; }); $('#f-old').checked = false; rows(); }, csv: (_, b) => later(b, async () => H.saveText((await api('POST', '/office/export', { ids: shown.map(r => r.id) })).csv, `Hayer timesheets ${today()}.csv`)) },
    inp: (el, t) => { if (!/^f-/.test(el.id) || (t === 'input' && el.type === 'checkbox')) return; f[el.id.slice(2)] = el.type === 'checkbox' ? el.checked : el.value; rows(); } };
}
function list(on) {
  if (on === 'daily' || on === 'weekly') { filt = { ...filt, type: on }; on = 'all'; }
  const x = on === 'all' ? finder('q type status from to sub mail', () => data.records, LISTCOLS) : finder('client caregiver type on wb we sub status q', () => data.records, ALLCOLS);
  shell(on, `<h1>${on === 'all' ? 'All Submissions' : 'Search Client Timesheets'}</h1><p class="mid">${on === 'all' ? 'Every timesheet submitted for every client, newest first.' : 'Results change as you type. Open any record to see the original PDF.'}</p>${x.html}`, { ...x.acts, del: id => delSheet(id, () => { if (/^#office-(all|daily|weekly)$/.test(location.hash)) x.rows(); }) }, x.inp); x.rows();
}
// ---- which timesheets are in, and which are missing, for any week ----
const TRACK = { missing: ['Missing', 'bad'], waiting: ['Not in yet', 'warn'], returned: ['Correction requested', 'warn'], in: ['Submitted', 'ok'] };
function tracker() {
  const f = filt; f.week = f.week || S.addDays(S.weekOf(today()), -7); f.by = f.by || 'caregiver';
  const all2 = S.tracker(f.week, data.records, data.caregivers, data.folders.filter(x => x.kind === 'client'), nowMs()), n = k => all2.filter(r => r.state === k).length, key = f.by === 'client' ? r => r.client : r => r.caregiver, k = Object.keys(TRACK);
  const l = all2.filter(r => (!f.state || r.state === f.state) && has(`${r.caregiver} ${r.client}`, f.name)).sort((a, b) => k.indexOf(a.state) - k.indexOf(b.state) || lastFirst(key(a)).localeCompare(lastFirst(key(b))));
  const cell = { caregiver: r => td('Caregiver', `<button class="link" data-a="cg" data-v="${r.caregiverId}">${esc(r.caregiver)}</button>`), client: r => td('Client', `<button class="link" data-a="fold" data-v="${r.clientId}">${esc(r.client)}</button>`) }, order = f.by === 'client' ? ['client', 'caregiver'] : ['caregiver', 'client'];
  const rows = l.length ? `<table class="grid"><thead><tr>${order.map(o => `<th>${o === 'client' ? 'Client' : 'Caregiver'}</th>`).join('')}<th>Status</th><th>Timesheets</th><th>Hours</th></tr></thead><tbody>${l.map(r => `<tr>${order.map(o => cell[o](r)).join('')}${td('Status', `<span class="tag ${TRACK[r.state][1]}">${TRACK[r.state][0]}</span>`)}${td('Timesheets', r.sheets.map(x => `<button class="link" data-a="open" data-v="${x.id}">${kind(x)}, ${x.dates}</button>`).join('<br>') || '<span class="mid">None</span>')}${td('Hours', r.sheets.length ? `<b>${S.dur(sum(r.sheets))}</b>` : '', 'num')}</tr>`).join('')}</tbody></table>` : `<p class="note">${all2.length ? 'Nothing matches. Change or clear the filters.' : 'No timesheets were expected for this week.'}</p>`;
  if ($('#trk') && view === 'office' && $('#trk').dataset.week === f.week + f.by) { $('#trk').innerHTML = rows; return; }
  shell('tracker', `<h1>Submitted &amp; Missing</h1><p class="mid">Who is expected to turn in a timesheet for the week, and whether it is in. Due Monday at 12:00 PM after the week ends.</p>
    <div class="row wkn"><button class="btn sm" data-a="mv" data-v="-7">Previous week</button><button class="btn sm" data-a="mv" data-v="7">Next week</button><b>Sunday ${S.fmtUS(f.week)} to Saturday ${S.fmtUS(S.addDays(f.week, 6))}</b></div>
    <div class="stats">${k.map(x => `<button class="stat ${n(x) && x === 'missing' ? 'bad' : ''}" data-a="st" data-v="${x}"><b class="num">${n(x)}</b><span>${TRACK[x][0]}</span></button>`).join('')}</div>
    <div class="card2"><div class="filters"><label class="f">Week containing<input type="date" id="t-week" value="${f.week}"></label><label class="f">Caregiver or client name<input type="search" id="t-name" value="${esc(f.name)}" autocomplete="off"></label><label class="f">Status<select id="t-state"><option value="">All</option>${k.map(x => `<option value="${x}" ${x === f.state ? 'selected' : ''}>${TRACK[x][0]}</option>`).join('')}</select></label><label class="f">List by<select id="t-by"><option value="caregiver">Caregiver</option><option value="client" ${f.by === 'client' ? 'selected' : ''}>Client</option></select></label></div></div>
    <div id="trk" data-week="${f.week}${f.by}">${rows}</div><p class="sm mid">Expected means the office assigned that caregiver to the client, or they turned in a timesheet for them in the four weeks before. To assign someone, open their caregiver record.</p>`,
  { mv: v => { f.week = S.addDays(f.week, +v); tracker(); }, st: v => { f.state = v; $('#t-state').value = v; tracker(); }, cg: v => go('#office-cg-' + v), fold: v => go('#office-folder-' + v) },
  (el, t) => { const q = /^t-(\w+)$/.exec(el.id); if (!q || (q[1] !== 'name' && t !== 'change')) return; if (q[1] === 'week') { if (!S.isDate(el.value)) return; f.week = S.weekOf(el.value); } else f[q[1]] = el.value; tracker(); });
}
// ---- clients ----
function clients() {
  const all2 = folders(), other = data.folders.filter(f => f.kind === 'custom').sort((a, b) => trail(a).localeCompare(trail(b))), u = unknown();
  const row = (g, i) => `<tr data-a="to" data-v="${g.id}">${td('No.', i + 1, 'num mid')}${td('Client folder', `<button class="link cf">${ICON.folder}<span>${esc(g.name)}${g.parent ? `<span class="sm mid">In ${esc(trail(F(g.parent)))}</span>` : ''}${since(g)}</span></button>`)}${td('Status', `<span data-a="stop">${pickStatus('client', g)}</span>`)}${td('Weekly', g.list.filter(r => r.type === 'weekly').length)}${td('Daily', g.list.filter(r => r.type === 'daily').length)}${td('Hours', `<b>${S.dur(sum(g.list))}</b>`, 'num')}${td('Last submitted', g.list.length ? S.fmtStamp(g.list.reduce((m, r) => (r.submittedAt > m ? r.submittedAt : m), '')) : 'None yet', 'sm')}${td('Delete', DELB('del', g.id, g.name))}</tr>`;
  const rows = () => { const k = S.nameKey(filt.folder || ''), hits = all2.filter(g => S.nameKey(g.name).includes(k)), l = hits.filter(g => inView(g, filt.view)).map((g, i) => [g, i]); $('#rows').innerHTML = l.length ? `<table class="grid"><thead><tr><th>No.</th><th>Client folder</th><th>Status</th><th>Weekly</th><th>Daily</th><th>Hours</th><th>Last submitted</th><th>Delete</th></tr></thead><tbody>${l.map(([g, i]) => row(g, i)).join('')}</tbody></table>` : `<p class="note">${k && all2.length ? `No ${filt.view === 'off' ? 'inactive ' : filt.view ? '' : 'active '}client has that name.${elsewhere(hits, filt.view, 'clients')}` : all2.length ? (filt.view === 'off' ? 'No inactive clients. To make a client inactive, change the status on the Active list.' : 'No active clients.') : 'No clients yet. Add each client here. Timesheets whose client name matches no folder wait in UNKNOWN TIMESHEETS.'}</p>`; };
  shell('clients', `<div class="row sp"><div><h1>Clients</h1><p class="mid">${plural(all2.length, 'client folder')}, by last name</p></div><div class="row"><button class="btn go" data-a="nc">New client folder</button><button class="btn" data-a="many">Add several clients</button><button class="btn" data-a="nf">New folder</button></div></div>
    ${u.all.length ? `<div class="folds">${foldCard(u)}</div>` : ''}${viewBar(all2, filt.view, 'clients')}<label class="f fsearch">Find a client<input type="search" id="ff" value="${esc(filt.folder)}"></label><div id="rows"></div>
    ${other.length || !u.all.length ? `<section class="sec"><h2>Other folders</h2><div class="folds">${u.all.length ? '' : foldCard(u)}${other.map(f => foldCard(f)).join('')}</div></section>` : ''}`,
  { to: v => { filt = {}; go('#office-folder-' + v); }, del: id => delClient(id, () => clients()), nc: () => folderDialog('client', null), many: () => manyClients(), nf: () => folderDialog('custom', null), view: v => { filt.view = v; clients(); } }, (el, t) => { if (el.id === 'ff') { filt.folder = el.value; rows(); } if (el.dataset.st && t === 'change') setStatus(el, () => { if (location.hash === '#office-clients') clients(); }); }); rows();
}
const TABS = [['', 'Client Timesheets'], ['weekly', 'Weekly Timesheets'], ['daily', 'Daily Timesheets'], ['all', 'All Submissions'], ['search', 'Search'], ['caregivers', 'Caregiver Records']];
function client(id, tab = '') {
  const g = { ...F(id) }, l = inF(id).sort(byDate), cur = l.filter(r => r.status !== 'replaced'), sub = kids(id), again = () => client(id, tab), of = t => cur.filter(r => r.type === t), n = { '': cur.length, weekly: of('weekly').length, daily: of('daily').length, all: l.length }; let body, x = {};
  if (tab === 'weekly') { const by = new Map(); of('weekly').forEach(r => { const w = S.weekOf(r.start); by.set(w, [...(by.get(w) || []), r]); }); body = [...by].map(([w, a]) => `<section class="wk"><h3>Sunday ${S.fmtUS(w)} to Saturday ${S.fmtUS(S.addDays(w, 6))}</h3>${grid(a, 'caregiver week hours sub status pdf')}</section>`).join('') || grid([], ''); }
  else if (tab === 'daily') body = grid(of('daily'), 'date caregiver in out hours sub status pdf');
  else if (tab === 'all') body = `<p class="mid">Every submission, including earlier versions.</p>${grid([...l].sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1)), 'sub caregiver type dates status pdf')}`;
  else if (tab === 'search') { x = finder('caregiver type on from to', () => l, 'dates caregiver type hours sub status pdf'); body = x.html; }
  else if (tab === 'caregivers') { const p = people().filter(c => c.at.has(id)); body = `<div class="row sp"><p class="mid">Caregivers who submitted for this client, or were assigned by the office.</p><button class="btn sm" data-a="cgs">All caregivers</button></div>${p.map(c => { const h = c.l.filter(r => r.clientId === id); return `<section class="card2 cgc"><div class="row sp"><h3>${esc(c.name)}${c.inactiveAt ? ' ' + OFF : ''}</h3><button class="link" data-a="cg" data-v="${c.id}">Open caregiver record</button></div>${reach(c)}<details ${p.length < 3 ? 'open' : ''}><summary><b>Submission history for this client</b> (${h.length})</summary>${grid(h, 'dates type hours sub status pdf', 'Nothing submitted for this client yet.')}</details></section>`; }).join('') || '<p class="note">No caregivers for this client yet.</p>'}`; }
  else body = [['daily', 'Daily Timesheets', 'date caregiver in out hours sub status pdf'], ['weekly', 'Weekly Timesheets', 'week caregiver hours sub status pdf']].map(([k, t, c]) => `<section class="sec"><h3>${t} <span class="ct">${n[k]}</span></h3>${grid(of(k), c, `No ${t} yet.`)}</section>`).join('');
  shell('clients', `<nav class="crumb" aria-label="Folder path"><button class="link" data-a="to" data-v="">Clients</button>${g.parent ? ` / <button class="link" data-a="to" data-v="${g.parent}">${esc(trail(F(g.parent)))}</button>` : ''} / <b>${esc(g.name)}</b></nav>
    <div class="row sp"><div class="chead">${ICON.folder}<div><h1>${esc(g.name)}</h1><p class="mid">${plural(cur.length, 'timesheet')}, ${S.dur(sum(cur))}${g.inactiveAt ? '. ' + since(g) : ''}</p></div></div><div class="row"><label class="stl">Status ${pickStatus('client', g)}</label><button class="btn sm" data-a="ren">Rename or move folder</button><button class="btn sm" data-a="nf">New folder inside</button><button class="btn sm red" data-a="rm">Delete client</button></div></div>
    ${sub.length ? `<div class="folds">${sub.map(f => foldCard(f)).join('')}</div>` : ''}<div class="row addts"><button class="btn go" data-a="addts" data-v="daily">+ Add Daily Timesheet</button><button class="btn go" data-a="addts" data-v="weekly">+ Add Weekly Timesheet</button></div><div class="tabs" role="group" aria-label="Sections of this client’s folder">${TABS.map(([k, t]) => `<button data-a="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}${k in n ? ` <span class="ct">${n[k]}</span>` : ''}</button>`).join('')}</div><h2>${TABS.find(t => t[0] === tab)[1]}</h2>${body}`,
  { to: v => { filt = {}; go(v ? '#office-folder-' + v : '#office-clients'); }, tab: k => { filt = {}; go(`#office-folder-${id}${k ? '-' + k : ''}`); }, cg: v => go('#office-cg-' + v), cgs: () => go('#office-caregivers'), addts: k => go(`#office-add-${k}-${id}`), nf: () => folderDialog('custom', id), ...folderActs(g, again), ...x.acts }, (el, t) => { if (el.dataset.st) { if (t === 'change') setStatus(el, () => { if (location.hash.startsWith('#office-folder-' + id)) again(); }); } else if (x.inp) x.inp(el, t); }); if (x.rows) x.rows();
}
const folderActs = (g, again) => ({
  ren: () => form('Rename or move folder', `<label class="f">Folder name<input name="name" maxlength="80" value="${esc(g.name)}" required></label><label class="f">Inside<select name="parent">${places(g.id, g.parent, 'Clients (top level)')}</select></label>${g.kind === 'client' ? '<p class="sm mid">Timesheets typed with the old name still come here.</p>' : ''}`, 'Save', v => filed('PUT', '/office/folders/' + g.id, v, 'Folder saved.', again)),
  rm: () => delClient(g.id, () => go(g.parent && F(g.parent) ? '#office-folder-' + g.parent : '#office-clients'))
});
// ---- caregivers ----
// Contact records joined to the timesheets filed under the same name. "at" is every client folder they belong to.
const people = () => data.caregivers.map(c => { const l = live().filter(r => S.nameKey(r.caregiver) === S.nameKey(c.name)).sort(byDate); return { ...c, l, at: new Set([...c.clients, ...l.map(r => r.clientId)].filter(id => F(id) && F(id).kind === 'client')) }; }).sort(byLast);
const tel = v => `<a href="tel:${esc(v.replace(/[^\d+]/g, ''))}">${esc(v)}</a>`, none2 = '<span class="mid">Not added yet</span>';
const reach = c => `<dl><dt>Phone</dt><dd>${c.phone ? tel(c.phone) : none2}</dd><dt>Email</dt><dd>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : none2}</dd>${c.notes ? `<dt>Office notes</dt><dd class="pre">${esc(c.notes)}</dd>` : ''}</dl>`;
function cgForm(c, then) {
  const auto = new Set(c ? c.l.map(r => r.clientId) : []);
  form(c ? `Edit ${esc(c.name)}` : 'Add a caregiver', `${c ? '' : '<label class="f">Full name<input name="name" maxlength="80" required autocomplete="off"></label><p class="sm mid">Use the name they type on timesheets, so their records join up.</p>'}<label class="f">Phone<input name="phone" type="tel" maxlength="40" value="${esc(c && c.phone)}" autocomplete="off"></label><label class="f">Email<input name="email" type="email" maxlength="120" value="${esc(c && c.email)}" autocomplete="off"></label>
    <fieldset class="nof"><legend><b>Assigned clients</b></legend><div class="pickl">${folders().filter(g => !g.inactiveAt || auto.has(g.id) || (c && c.clients.includes(g.id))).map(g => `<label class="ck"><input type="checkbox" data-c="${g.id}" ${auto.has(g.id) ? 'checked disabled' : c && c.clients.includes(g.id) ? 'checked' : ''}><span>${esc(g.name)}${auto.has(g.id) ? ' <span class="sm mid">(has submitted)</span>' : ''}${g.inactiveAt ? ' <span class="sm mid">(Inactive)</span>' : ''}</span></label>`).join('') || '<p class="mid">No active client folders yet.</p>'}</div></fieldset>
    <label class="f">Office notes<textarea name="notes" maxlength="500">${esc(c && c.notes)}</textarea></label>`, 'Save', v => filed(c ? 'PUT' : 'POST', '/office/caregivers' + (c ? '/' + c.id : ''), { ...v, clients: [...dlg.querySelectorAll('[data-c]:checked:not(:disabled)')].map(e => e.dataset.c) }, 'Caregiver saved.', then));
}
function caregivers() {
  const all2 = people(), rows = () => { const k = filt.cg || '', hits = all2.filter(c => has(`${c.name} ${c.phone} ${c.email}`, k)), l = hits.filter(c => inView(c, filt.view)); $('#rows').innerHTML = l.length ? `<table class="grid"><thead><tr><th>Caregiver</th><th>Status</th><th>Phone</th><th>Email</th><th>Clients</th><th>Weekly</th><th>Daily</th><th>Hours</th><th>Delete</th></tr></thead><tbody>${l.map(c => `<tr data-a="cg" data-v="${c.id}">${td('Caregiver', `<button class="link">${esc(c.name)}</button>${c.inactiveAt ? '<br>' + since(c) : ''}`)}${td('Status', `<span data-a="stop">${pickStatus('caregiver', c)}</span>`)}${td('Phone', c.phone ? esc(c.phone) : none2, 'num')}${td('Email', c.email ? esc(c.email) : none2)}${td('Clients', [...c.at].map(id => esc(F(id).name)).join(', ') || '<span class="mid">None</span>')}${td('Weekly', c.l.filter(r => r.type === 'weekly').length)}${td('Daily', c.l.filter(r => r.type === 'daily').length)}${td('Hours', `<b>${S.dur(sum(c.l))}</b>`, 'num')}${td('Delete', DELB('del', c.id, c.name))}</tr>`).join('')}</tbody></table>` : `<p class="note">${k && all2.length ? `No ${filt.view === 'off' ? 'inactive ' : filt.view ? '' : 'active '}caregiver matches.${elsewhere(hits, filt.view, 'caregivers')}` : all2.length ? (filt.view === 'off' ? 'No inactive caregivers. To make a caregiver inactive, change the status on the Active list.' : 'No active caregivers.') : 'No caregivers yet.'}</p>`; };
  shell('caregivers', `<div class="row sp"><div><h1>Caregivers</h1><p class="mid">${plural(all2.length, 'caregiver')}, by last name. A record is made with a caregiver’s first timesheet.</p></div><button class="btn go" data-a="add">Add a caregiver</button></div>${viewBar(all2, filt.view, 'caregivers')}<label class="f fsearch">Find a caregiver<input type="search" id="fc" value="${esc(filt.cg)}"></label><div id="rows"></div>`,
    { cg: v => { filt = {}; go('#office-cg-' + v); }, del: id => delCg(id, () => caregivers()), add: () => cgForm(null, d => go('#office-cg-' + d.id)), view: v => { filt.view = v; caregivers(); } }, (el, t) => { if (el.id === 'fc') { filt.cg = el.value; rows(); } if (el.dataset.st && t === 'change') setStatus(el, () => { if (location.hash === '#office-caregivers') caregivers(); }); }); rows();
}
function caregiver(id) {
  const c = people().find(x => x.id === id); if (!c) return go('#office-caregivers');
  shell('caregivers', `<nav class="crumb" aria-label="Path"><button class="link" data-a="sec" data-v="caregivers">Caregivers</button> / <b>${esc(c.name)}</b></nav><div class="row sp"><div class="chead">${ICON.person}<div><h1>${esc(c.name)}</h1><p class="mid">${plural(c.l.length, 'timesheet')}, ${S.dur(sum(c.l))}${c.inactiveAt ? '. ' + since(c) : ''}</p></div></div><div class="row"><label class="stl">Status ${pickStatus('caregiver', c)}</label><button class="btn" data-a="edit">Edit contact and clients</button><button class="btn red" data-a="del">Delete caregiver</button></div></div>
    <div class="two even"><section class="card2"><h2>Contact</h2>${reach(c)}</section><section class="card2"><h2>Clients</h2><div class="row">${[...c.at].map(x => `<button class="btn sm" data-a="to" data-v="${x}">${esc(F(x).name)}${F(x).inactiveAt ? ' (Inactive)' : ''}</button>`).join('') || '<p class="mid">No clients yet.</p>'}</div></section></div><section class="sec"><h2>Submission history</h2>${grid(c.l, 'client type dates hours sub status pdf')}</section>`,
  { del: () => delCg(id, () => go('#office-caregivers')), edit: () => cgForm(c, () => caregiver(id)), to: v => go('#office-folder-' + v) }, (el, t) => { if (el.dataset.st && t === 'change') setStatus(el, () => { if (location.hash === '#office-cg-' + id) caregiver(id); }); });
}
// ---- payroll ----
// The hours come from approved timesheets, worked out by the server. The office can type over them and add notes until the payroll is finished.
let paying = Promise.resolve();
const period = v => `${S.fmtUS(v.start)} – ${S.fmtUS(v.end)}`, hrs = m => `<b class="num">${S.hm(m)}</b><span class="sm mid">${S.dec(m)} hours</span>`;
const weekTags = w => `<span class="tags">${w.approved ? `<span class="tag ok">Approved${w.approved > 1 ? ` (${w.approved})` : ''}</span>` : ''}${w.pending ? `<span class="tag warn">Pending: ${S.hm(w.waiting)} not counted</span>` : ''}${w.missing ? '<span class="tag bad">Missing</span>' : w.none && !w.typed ? '<span class="tag off">Not due yet</span>' : ''}</span>`;
const weekWhy = w => (w.typed ? `<span class="sm"><b>Changed by the office.</b> Timesheets: ${S.hm(w.auto)}</span>` : `<span class="sm mid">${S.dec(w.minutes)} hours</span>`);
const payHead = v => `<thead><tr><th>HHA Name</th><th>Week 1<br><span class="sm">${S.fmtDate(v.start)} to ${S.fmtDate(S.addDays(v.start, 6))}</span></th><th>Week 2<br><span class="sm">${S.fmtDate(v.mid)} to ${S.fmtDate(v.end)}</span></th><th>Total Hours</th><th>Notes</th></tr></thead>`;
const payFoot = v => `<tfoot><tr><td data-l=""><b>All caregivers</b></td><td data-l="Week 1" id="t1">${hrs(v.week1)}</td><td data-l="Week 2" id="t2">${hrs(v.week2)}</td><td data-l="Total Hours" id="t3">${hrs(v.total)}</td><td></td></tr></tfoot>`;
const historyCard = l => `<button class="fold" data-a="hist">${ICON.folder}<span><b>PAYROLL HISTORY</b><span class="sm mid">${plural(l.length, 'finished payroll')}</span></span></button>`;
const payTo = { hist: () => go('#office-payroll-history'), pay: v => go('#office-payroll' + (v ? '-' + v : '')) };
async function payroll(which) {
  const x = await api('GET', '/office/payroll' + (which && which !== 'history' ? '/' + which : ''));
  if (which === 'history') return shell('payroll', `<nav class="crumb" aria-label="Path"><button class="link" data-a="pay" data-v="">PAYROLL</button> / <b>PAYROLL HISTORY</b></nav><h1>PAYROLL HISTORY</h1><p class="mid">Every finished payroll, newest first. These records are permanent.</p>${x.history.length ? `<table class="grid"><thead><tr><th>Pay period</th><th>Total hours</th><th>Caregivers with hours</th><th>Finished by</th><th>Finished</th></tr></thead><tbody>${x.history.map(h => `<tr data-a="pay" data-v="${h.start}">${td('Pay period', `<button class="link">${period(h)}</button>`)}${td('Total hours', `<b>${S.hm(h.total)}</b>`, 'num')}${td('Caregivers with hours', h.people)}${td('Finished by', esc(h.by))}${td('Finished', S.fmtStamp(h.at), 'sm')}</tr>`).join('')}</tbody></table>` : '<p class="note">No finished payrolls yet. When you finish a pay period, it is saved here.</p>'}`, payTo);
  let v = x.view; v.removed = v.removed || []; const last = [...v.rows].sort(byLast), old = !!x.saved, ids = new Set(v.pending || []), wait = data.records.filter(r => ids.has(r.id)), start = v.start;
  if (old) return shell('payroll', `<nav class="crumb" aria-label="Path"><button class="link" data-a="pay" data-v="">PAYROLL</button> / <button class="link" data-a="hist">PAYROLL HISTORY</button> / <b>${period(v)}</b></nav><h1>HHA Payroll Summary</h1><p class="payp">Pay Period <b>${period(v)}</b></p><p class="note ok"><b>Finished by ${esc(v.by)}</b>, ${S.fmtStamp(v.at)}. This is the permanent record and cannot be changed.</p>
    <table class="grid payt">${payHead(v)}<tbody>${last.map(r => `<tr>${td('HHA Name', `<b>${esc(r.name)}</b>`)}${r.weeks.map((w, i) => td(`Week ${i + 1}`, `<span class="wkc">${hrs(w.minutes)}${w.typed ? `<span class="sm"><b>Changed by ${esc(w.typed.by)}.</b> Timesheets: ${S.hm(w.auto)}</span>` : ''}</span>`)).join('')}${td('Total Hours', `<span class="wkc tt">${hrs(r.total)}</span>`)}${td('Notes', r.notes ? `<span class="pre">${esc(r.notes)}</span>` : `<span class="mid">None</span>`)}</tr>`).join('')}</tbody>${payFoot(v)}</table>`, payTo);
  const step = n => S.addDays(start, n), when = x.open === start ? '' : `<button class="btn sm" data-a="pay" data-v="">Go to the payroll that is due next</button>`;
  shell('payroll', `<div class="row sp"><div><h1>PAYROLL</h1><p class="mid">Biweekly hours for every caregiver, from approved timesheets.</p></div>${historyCard(x.history)}</div>
    <section class="sec payh"><div class="row sp"><div><h2>HHA Payroll Summary</h2><p class="payp">Pay Period <b>${period(v)}</b></p></div><div class="row"><button class="btn sm" data-a="pay" data-v="${step(-14)}">Previous period</button><button class="btn sm" data-a="pay" data-v="${step(14)}">Next period</button>${when}</div></div>
    <div class="stats"><div class="stat hero"><b class="num" id="st">${S.hm(v.total)}</b><span>Total hours, all caregivers</span></div><div class="stat"><b class="num">${v.approved}</b><span>Approved timesheets, counted</span></div><div class="stat ${ids.size ? 'warn' : ''}"><b class="num">${ids.size}</b><span>Pending timesheets, not counted</span></div><div class="stat ${v.missing ? 'bad' : ''}"><b class="num" id="sm">${v.missing}</b><span>Weeks with a missing timesheet</span></div></div>
    ${x.late.length ? `<div class="note warn"><b>Hours changed after an earlier payroll was saved.</b> That payroll stays as it was. If the difference is owed, change the hours here and add a note, then mark it as handled.<ul class="list">${x.late.map(l => `<li><span><b>${esc(l.name)}</b>, ${period(l)}: was ${S.hm(l.was)}, timesheets now say ${S.hm(l.now)}</span><button class="btn sm" data-a="seen" data-v="${l.key}">Mark as handled</button></li>`).join('')}</ul></div>` : ''}
    <p class="sm mid">To change hours, type them like 20:30 or 20.5. Clear the box to go back to the timesheets. Changes save by themselves. Overnight shifts count on the day they start. <b id="ps" role="status"></b></p>
    ${last.length ? `<table class="grid payt">${payHead(v)}<tbody>${last.map(r => `<tr data-r="${r.id}">${td('HHA Name', `<span class="wkc"><button class="link" data-a="cg" data-v="${r.id}">${esc(r.name)}</button>${r.inactive ? OFF : ''}${r.like ? `<span class="sm">Similar name: ${esc(r.like)}. Check they are two people.</span>` : ''}${r.same ? `<span class="sm">${S.hm(r.same)} was on two timesheets and counted once.</span>` : ''}<button class="link del" data-a="off" data-v="${r.id}" aria-label="Remove ${esc(r.name)} from payroll">Remove</button></span>`)}${r.weeks.map((w, i) => td(`Week ${i + 1}`, `<span class="wkc"><input data-w="${i}" inputmode="text" autocomplete="off" maxlength="6" value="${S.hm(w.minutes)}" aria-label="Week ${i + 1} hours for ${esc(r.name)}"><span class="wy">${weekWhy(w)}</span><span class="wt">${weekTags(w)}</span></span>`)).join('')}${td('Total Hours', `<span class="wkc tt">${hrs(r.total)}</span>`)}${td('Notes', `<textarea data-n maxlength="500" rows="2" placeholder="Add notes" aria-label="Payroll notes for ${esc(r.name)}">${esc(r.notes)}</textarea>`)}</tr>`).join('')}</tbody>${payFoot(v)}</table>` : `<p class="note">${v.removed.length ? 'Every name was removed from this payroll.' : 'No caregivers yet. They appear here from the Caregivers section.'}</p>`}
    ${v.removed.length ? `<div class="note" id="offl"><b>Removed from this payroll</b><ul class="list">${v.removed.map(r => `<li><span>${esc(r.name)}${r.minutes ? `, <b>${S.hm(r.minutes)} of approved hours not counted</b>` : ''}</span><button class="btn sm" data-a="on" data-v="${r.id}">Put back</button></li>`).join('')}</ul></div>` : ''}
    <div class="row payend"><button class="btn go" data-a="fin" ${v.over && last.length ? '' : 'disabled'}>Finish and save to PAYROLL HISTORY</button><p class="sm mid">${v.over ? 'Saves this payroll permanently and opens the next pay period.' : `You can finish this payroll after the period ends on ${S.fmtUS(v.end)}.`}</p></div></section>
    ${wait.length ? `<section class="sec"><h2>Waiting for approval</h2><p class="mid">These hours are not in the payroll yet. Open each one and approve it.</p>${grid(wait, 'client caregiver type dates hours status')}</section>` : ''}`,
  { ...payTo, cg: id => go('#office-cg-' + id), on: (id, b) => later(b, async () => { await api('PUT', '/office/payroll/' + start, { id, off: false }); await payroll(which); }, 'The name is back on this payroll.'),
    off: id => { if (!ready()) return; const q = v.rows.find(z => z.id === id); ask('Remove this name from payroll?', `<b>${esc(q.name)}</b>${q.total ? `, with <b>${S.hm(q.total)}</b> in this pay period` : ''}.<br><br>The name moves to the Recycle Bin with the hours and notes typed here. Timesheets and the caregiver record stay. The name stays off payroll until you restore it, or the caregiver has a timesheet in a later pay period.`, 'Remove from payroll', () => paying.then(async () => { await api('PUT', '/office/payroll/' + start, { id, off: true }); await payroll(which); toast('Moved to the Recycle Bin.'); })); }, seen: (k, b) => later(b, async () => { await api('PUT', '/office/payroll/' + start, { seen: k }); await payroll(which); }, 'Marked as handled.'),
    fin: (_, b) => { const act = document.activeElement; if (act && act.blur) act.blur(); paying.then(() => { if ($('[data-r] [aria-invalid]')) return toast('Fix the hours marked in red first.'); const p = ids.size, m = v.missing;
      ask(`Finish payroll for ${period(v)}?`, `Total: <b>${S.hm(v.total)}</b> for all caregivers. After this it cannot be changed.${p || m ? `<br><br><b>Not included:</b> ${[p && plural(p, 'pending timesheet'), m && `${plural(m, 'week')} with a missing timesheet`].filter(Boolean).join(' and ')}.` : ''}`, 'Finish and save', () => later(b, async () => { await api('POST', `/office/payroll/${start}/finish`, { total: v.total }); if (location.hash === '#office-payroll') await payroll(); else go('#office-payroll'); top(); }, 'Payroll saved in PAYROLL HISTORY. The next pay period is ready.')); }); } },
  (el, t) => {
    if (t !== 'change' || !el.closest('[data-r]')) return; const tr = el.closest('[data-r]'), id = tr.dataset.r, body2 = { id };
    if (el.dataset.w !== undefined) { const i = +el.dataset.w, m = S.typedHours(el.value), now2 = v.rows.find(r => r.id === id).weeks[i]; if (Number.isNaN(m)) { el.setAttribute('aria-invalid', 'true'); return toast('Enter hours like 20:30 or 20.5.'); } el.removeAttribute('aria-invalid'); body2['w' + (i + 1)] = m === now2.auto ? null : m; } else body2.notes = el.value;
    const say = m => { const e = $('#ps'); if (e) e.textContent = m; }; say('Saving…');
    paying = paying.then(async () => {
      try { v = (await api('PUT', '/office/payroll/' + start, body2)).view; } catch (e) { say('Not saved.'); el.setAttribute('aria-invalid', 'true'); return toast(e.message); }
      el.removeAttribute('aria-invalid'); if (!tr.isConnected) return; const r = v.rows.find(q => q.id === id); r.weeks.forEach((w, i) => { const c = tr.querySelector(`[data-w="${i}"]`); if (c === el) c.value = S.hm(w.minutes); c.parentNode.querySelector('.wy').innerHTML = weekWhy(w); c.parentNode.querySelector('.wt').innerHTML = weekTags(w); });
      tr.querySelector('.tt').innerHTML = hrs(r.total); $('#t1').innerHTML = hrs(v.week1); $('#t2').innerHTML = hrs(v.week2); $('#t3').innerHTML = hrs(v.total); $('#st').textContent = S.hm(v.total); $('#sm').textContent = v.missing; say('Saved.');
    });
  });
}
// ---- backups ----
const BK = { success: ['SUCCESS', 'ok'], running: ['IN PROGRESS', ''], requested: ['IN PROGRESS', ''], failed: ['FAILED', 'bad'], attention: ['NEEDS ATTENTION', 'warn'] }, bkTag = s => `<span class="tag ${BK[s][1]}">${BK[s][0]}</span>`;
const size = n => (!n ? '0 KB' : n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`), KIND = { daily: 'Nightly backup', manual: 'Backup asked for by the office', 'before-update': 'Backup before an update', 'restore-test': 'Recovery test' };
let bkTimer; async function backupPage() {
  clearTimeout(bkTimer); const x = await api('GET', '/office/backups'), L = x.last && x.last.info, T = x.tested && x.tested.info, not = '<span class="mid">Not yet</span>', at = r => (r ? S.fmtStamp(r.finishedAt) : not), busyNow = x.state === 'running';
  shell('me', `<div class="row sp"><div><h1>Backup Status</h1><p class="mid">Copies of every record and PDF, so they can be brought back.</p></div>${bkTag(x.state)}</div>${H.demo ? '<p class="note warn"><b>Sample only.</b> This demo has no server, so no real backup runs here. This page shows how the real one will look.</p>' : ''}
    ${x.warnings.length ? `<div class="note ${x.state === 'failed' ? 'bad' : 'warn'}" role="status"><b>${x.state === 'failed' ? 'FAILED' : 'NEEDS ATTENTION'}</b><ul class="todo">${x.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : x.state === 'success' ? '<p class="note ok"><b>SUCCESS.</b> The newest backup was copied, read back and checked in every place.</p>' : ''}
    <div class="two even"><section class="card2"><h2>Last checked backup</h2><dl><dt>Database</dt><dd>${at(x.last)}</dd><dt>Files (PDFs)</dt><dd>${at(x.last)}${L ? `<br><span class="sm mid">${plural(L.files, 'PDF')}, ${L.added} new</span>` : ''}</dd><dt>Size</dt><dd>${L ? size(L.bytes) : not}</dd><dt>Integrity</dt><dd>${L ? 'Read back and matched in every place' : not}</dd></dl></section>
    <section class="card2"><h2>Schedule and storage</h2><dl><dt>Next backup</dt><dd>${x.next ? S.fmtStamp(x.next) : '<b>Not scheduled</b>'}</dd><dt>Kept in</dt><dd>${x.places.map(p => `${esc(p.name)}<br><span class="sm mid">${esc(p.where)}</span>`).join('<br>') || not}</dd><dt>Last passed recovery test</dt><dd>${at(x.tested)}${T ? `<br><span class="sm mid">${plural(T.records, 'timesheet')} and ${plural(T.files, 'PDF')} opened and checked</span>` : ''}</dd></dl></section></div>
    ${user.manager ? `<div class="row"><button class="btn go" data-a="now" data-v="manual" ${busyNow ? 'disabled' : ''}>Back up now</button><button class="btn" data-a="now" data-v="restore-test" ${busyNow ? 'disabled' : ''}>Run a recovery test</button></div><p class="sm mid">A recovery test restores the newest backup into a separate, temporary database and opens every record. Your real records are not touched.</p>` : ''}
    <section class="sec"><h2>History</h2>${x.runs.length ? `<table class="grid bkh"><thead><tr><th>What</th><th>Started</th><th>Status</th><th>Details</th></tr></thead><tbody>${x.runs.map(r => `<tr>${td('What', KIND[r.kind])}${td('Started', S.fmtStamp(r.startedAt), 'sm')}${td('Status', bkTag(r.status))}${td('Details', esc(r.message) || (r.status === 'success' ? (r.kind === 'restore-test' ? `${plural(r.info.records, 'timesheet')} opened and checked` : `${size(r.info.bytes)}, ${plural(r.info.files, 'PDF')}, checked in ${plural(r.info.places.length, 'place')}`) : ''))}</tr>`).join('')}</tbody></table>` : '<p class="note">No backups yet.</p>'}</section>`,
  { now: (k, b) => later(b, async () => { await api('POST', '/office/backups', { kind: k }); await backupPage(); }, 'Started. This page updates by itself.') });
  if (busyNow) bkTimer = setTimeout(() => { if (location.hash === '#office-backups' && user) backupPage().catch(() => {}); }, 3000);
}
const WHY = r => (r.why === 'similar' && r.suggest && F(r.suggest) ? `“${esc(r.client)}” looks like <b>${esc(F(r.suggest).name)}</b>, but is not the same.` : r.why === 'name' ? `“${esc(r.client)}” is not a full client name.` : r.why === 'new' ? `There is no client folder named “${esc(r.client)}”.` : 'Waiting for the office to choose a folder.');
function form(title, inner, yes, fn) { // a small pop-up form
  dlg.innerHTML = `<form method="dialog"><h2>${title}</h2>${inner}${errBox}<div class="row"><button type="button" class="btn" id="an">Cancel</button><button class="btn go">${yes}</button></div></form>`; dlg.showModal(); $('#an').onclick = () => dlg.close();
  const f = dlg.querySelector('form'); f.onsubmit = e => { e.preventDefault(); send(f, async () => { await fn(Object.fromEntries(new FormData(f))); dlg.close(); }); };
}
// ---- deleting. Everything goes to the Recycle Bin first; only Delete Permanently, inside the Recycle Bin, erases ----
const KEEP = 'Ohio Medicaid requires records of services you billed to be kept for six years after payment, or until an open audit ends. Do not erase those.';
function del(kind, id, name, l, extra, then) {
  if (!ready()) return;
  const sheets = new Set(l.map(r => r.sheetId)).size, what = { timesheet: 'timesheet', client: F(id) && F(id).kind !== 'client' ? 'folder' : 'client', caregiver: 'caregiver' }[kind];
  form(`Delete this ${what}?`, `<p><b>${esc(name)}</b></p>${extra}<p class="note"><b>It moves to the Recycle Bin.</b> You can restore it from there at any time.</p>`, 'Move to Recycle Bin', v => filed('POST', '/office/delete', { kind, id, count: sheets, sheets: v.sheets === 'yes', confirm: 'DELETE' }, `${what[0].toUpperCase() + what.slice(1)} moved to the Recycle Bin.`, then));
  dlg.querySelector('.btn.go').classList.add('kill'); $('#an').focus();
}
const delSheet = (id, then) => { const r = data.records.find(x => x.id === id), l = data.records.filter(x => x.sheetId === r.sheetId); del('timesheet', id, `${r.client}, ${kind(r)}, ${r.dates}`, l, `<p>By ${esc(r.caregiver)}, ${S.dur(r.minutes)}, ID ${r.no}. ${l.length > 1 ? `All ${l.length} versions and their PDFs go with it.` : 'Its PDF goes with it.'} Its hours leave the dashboard and any payroll that is not finished.</p>`, then); };
const delClient = (id, then) => { const g = F(id), l = [], walk = x => { l.push(...inF(x)); kids(x).forEach(k => walk(k.id)); }; walk(id); const n = new Set(l.map(r => r.sheetId)).size, k = kids(id).length; del('client', id, g.name, l, `<p>${n ? `<b>${plural(n, 'timesheet')}</b> with their PDFs, from every caregiver, go with it` : 'There are no timesheets in it'}${k ? `, and ${plural(k, 'folder')} inside` : ''}.${n ? ' Their hours leave the dashboard and any payroll that is not finished.' : ''}</p>`, then); };
const delCg = (id, then) => { const c = people().find(x => x.id === id), l = data.records.filter(r => S.nameKey(r.caregiver) === S.nameKey(c.name) && r.status !== 'replaced'), n = l.length; del('caregiver', id, c.name, l, `<p>The contact record goes, and the name leaves Caregivers and any payroll that is not finished.</p>${n ? `<fieldset class="nof"><legend><b>Their ${plural(n, 'timesheet')}</b></legend><label class="ck"><input type="radio" name="sheets" value="no" checked><span>Keep them in the client folders</span></label><label class="ck"><input type="radio" name="sheets" value="yes"><span>Move them to the Recycle Bin too</span></label></fieldset>` : ''}`, then); };
// ---- the Recycle Bin ----
const BIN = { timesheet: ['Timesheet', 'All Submissions'], client: ['Client', 'Clients'], folder: ['Folder', 'Clients, Other folders'], caregiver: ['Caregiver', 'Caregivers'], payroll: ['Payroll name', 'PAYROLL'] };
const binWhat = x => { const n = x.items.length, one2 = x.items[0], h = S.dur(sum(x.items)); return x.kind === 'timesheet' ? `${one2.type === 'weekly' ? 'Weekly' : 'Daily'} timesheet, ${one2.dates}<br>By ${esc(one2.caregiver)}, <b>${S.dur(one2.minutes)}</b>` : x.kind === 'payroll' ? `Pay period ${period(x)}<br><b>${S.hm(x.minutes)}</b> hours` : x.kind === 'caregiver' ? `Contact record${n ? `, ${plural(n, 'timesheet')}, <b>${h}</b>` : x.kept ? `<br>${plural(x.kept, 'timesheet')} stayed in the client folders` : ''}` : `${n ? `${plural(n, 'timesheet')}, <b>${h}</b>` : 'No timesheets'}${x.folders.length ? `<br>${plural(x.folders.length, 'folder')} inside` : ''}`; };
const binMore = x => { const row = (a, b) => (b ? `<dt>${a}</dt><dd class="pre">${esc(b)}</dd>` : ''), one2 = x.kind === 'timesheet' ? x.items[0] : null, st = { submitted: 'Submitted', approved: 'Approved', returned: 'Correction requested' };
  return `<details class="binx"><summary>Details</summary><dl>${row('Kind', BIN[x.kind][0])}${row('Deleted by', x.by)}${x.inactive ? row('Status', 'Inactive') : ''}${one2 ? row('Submission ID', one2.no) + row('Client folder', one2.folder) + row('Status', st[one2.status]) + row('Versions', one2.versions > 1 ? String(one2.versions) : '') : ''}${row('Inside folder', x.inside)}${row('Folders inside', (x.folders || []).join(', '))}${row('Phone', x.phone)}${row('Email', x.email)}${row('Clients', (x.clients || []).join(', '))}${row('Notes', x.notes)}</dl>${!one2 && x.items.length ? `<ul class="list">${x.items.map(i => `<li><span>${esc(i.client)}, ${i.type === 'weekly' ? 'Weekly' : 'Daily'}, ${i.dates}<br><span class="sm mid">By ${esc(i.caregiver)}, ${S.dur(i.minutes)}, ${st[i.status]}, ID ${i.no}</span></span></li>`).join('')}</ul>` : ''}</details>`; };
function sureDel(title, inner, l, yes, fn) { // the only place where records are erased, so DELETE must be typed
  form(title, `${inner}<p class="note bad"><b>This cannot be undone. The records cannot be recovered in this portal.</b></p>${l.some(x => x.items.length) ? `<p class="sm">${KEEP}</p>` : ''}<label class="f">Type DELETE to confirm<input name="confirm" id="dw" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10"></label>`, yes, async v => { if (v.confirm.trim().toUpperCase() !== 'DELETE') throw new Error('Type the word DELETE to confirm.'); await fn(); });
  const b = dlg.querySelector('.btn.go'); b.classList.add('kill'); b.disabled = true; $('#dw').oninput = e => { b.disabled = e.target.value.trim().toUpperCase() !== 'DELETE'; }; $('#dw').focus();
}
function recycle() {
  const l = data.bin || [], find = id => l.find(x => x.id === id), again = () => { if (location.hash === '#office-bin') recycle(); }, back2 = x => (x.kind === 'timesheet' && x.items[0].folder ? x.items[0].folder + ' and All Submissions' : BIN[x.kind][1]);
  const rows = () => { const f = filt, m = l.filter(x => (!f.kind || x.kind === f.kind) && has(`${x.name} ${x.items.map(i => `${i.client} ${i.caregiver} ${i.no}`).join(' ')}`, f.bin)); $('#rows').innerHTML = m.length ? `<table class="grid bing"><thead><tr><th>Record name</th><th>Original section</th><th>Deleted</th><th>What it is</th><th>Actions</th></tr></thead><tbody>${m.map(x => `<tr>${td('Record name', `<b>${esc(x.name)}</b>`)}${td('Original section', BIN[x.kind][1])}${td('Deleted', S.fmtStamp(x.at), 'sm')}${td('What it is', `<div class="binw">${binWhat(x)}${binMore(x)}</div>`)}${td('Actions', `<span class="acts"><button class="btn sm" data-a="back1" data-v="${x.id}" aria-label="Restore ${esc(x.name)}">Restore</button><button class="link del" data-a="gone1" data-v="${x.id}" aria-label="Delete ${esc(x.name)} permanently">Delete Permanently</button></span>`)}</tr>`).join('')}</tbody></table>` : `<p class="note">${l.length ? 'Nothing matches. Change or clear the search.' : 'The Recycle Bin is empty. Deleted records appear here.'}</p>`; };
  shell('bin', `<div class="row sp"><div><h1>Recycle Bin</h1><p class="mid">${plural(l.length, 'deleted record')}. They stay here until you restore them or delete them permanently.</p></div><button class="btn red" data-a="none" ${l.length ? '' : 'disabled'}>Empty Recycle Bin</button></div>
    <div class="filters"><label class="f">Find a deleted record<input type="search" id="b-bin" value="${esc(filt.bin)}" autocomplete="off"></label><label class="f">Kind<select id="b-kind"><option value="">All kinds</option>${Object.entries(BIN).map(([k, v]) => `<option value="${k}" ${filt.kind === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div><div id="rows"></div>`,
  { back1: (id, b) => { const x = find(id); busy(b, async () => { data = clock(await api('POST', `/office/bin/${id}/restore`, {})); again(); toast(`${x.name} is back in ${back2(x)}.${data.note ? ' ' + data.note : ''}`); }); },
    gone1: id => { const x = find(id); sureDel('Delete permanently?', `<p><b>${esc(x.name)}</b>, ${BIN[x.kind][0].toLowerCase()}</p><p>${binWhat(x)}</p>`, [x], 'Delete Permanently', () => filed('POST', `/office/bin/${id}/erase`, { confirm: 'DELETE' }, 'Permanently deleted.', again)); },
    none: () => sureDel('Empty the Recycle Bin?', `<p>This erases <b>${l.length === 1 ? 'the 1 record' : `all ${l.length} records`}</b> in the Recycle Bin${filt.bin || filt.kind ? ', also the ones your search is hiding now' : ''}.</p>`, l, 'Empty Recycle Bin', () => filed('POST', '/office/bin/empty', { confirm: 'DELETE', ids: l.map(x => x.id) }, 'The Recycle Bin is empty.', again)) },
  (el, t) => { if (/^b-/.test(el.id)) { filt[el.id.slice(2)] = el.value; rows(); } }); rows();
}
const places = (skip, sel, none) => { const bad = f => f && (f.id === skip || bad(F(f.parent))); return `${none ? `<option value="">${none}</option>` : ''}${data.folders.filter(f => !bad(f) && (none ? f.kind !== 'unknown' : true)).sort((a, b) => trail(a).localeCompare(trail(b))).map(f => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(trail(f))}${f.inactiveAt ? ' (Inactive)' : ''}</option>`).join('')}`; };
const filed = async (m, p, v, msg, then) => { data = clock(await api(m, p, v)); then(data); toast(msg); };
function moveDialog(id, then) {
  const r = data.records.find(x => x.id === id), exact = data.folders.find(f => f.kind === 'client' && S.nameKey(f.name) === S.nameKey(r.client)), to = r.suggest && F(r.suggest) ? r.suggest : exact && exact.id !== r.clientId ? exact.id : '';
  form('Move timesheet', `<p>${esc(nameOf(r))}<br><span class="mid">Client as typed: <b>${esc(r.client)}</b>. Now in ${esc(trail(F(r.clientId)))}.</span></p><label class="f">Move to<select name="folderId" id="mv"><option value="">Choose a folder</option><option value="new">+ New client folder</option>${places(r.clientId, to)}</select></label><label class="f" id="mn" hidden>Client’s full name<input name="newClient" maxlength="80" value="${esc(r.client)}"></label>
    <label class="ck box" id="mr"><input type="checkbox" name="remember"><span>From now on, file “${esc(r.client)}” in this client’s folder automatically</span></label>`, 'Move', async v => {
    if (!v.folderId) throw new Error('Choose a folder.'); const isNew = v.folderId === 'new'; if (isNew && !v.newClient.trim()) throw new Error('Enter the client’s full name.');
    await filed('POST', `/office/subs/${id}/move`, { folderId: isNew ? undefined : v.folderId, newClient: isNew ? v.newClient : undefined, remember: !!v.remember }, 'Timesheet moved.', then); });
  if (!to && r.why === 'new' && S.fullName(r.client)) $('#mv').value = 'new'; const e = $('#mv'), ch = () => { $('#mn').hidden = e.value !== 'new'; $('#mr').hidden = !S.fullName(r.client) || !(e.value === 'new' || (F(e.value) || {}).kind === 'client'); $('#mr input').checked = !$('#mr').hidden && (r.why === 'similar' || e.value === 'new'); }; e.onchange = ch; ch();
}
function folderDialog(kind2, parent) {
  form(kind2 === 'client' ? 'New client folder' : 'New folder', `<label class="f">${kind2 === 'client' ? 'Client’s full name' : 'Folder name'}<input name="name" maxlength="80" required autocomplete="off"></label><label class="f">Inside<select name="parent">${places(null, parent, 'Clients (top level)')}</select></label>${kind2 === 'client' ? '<p class="sm mid">Timesheets for this name will be filed here automatically. Any that are waiting under this name in UNKNOWN TIMESHEETS move in now.</p>' : ''}`, 'Create folder', v => filed('POST', '/office/folders', { ...v, kind: kind2 }, 'Folder created.', d => (d.moved && setTimeout(() => toast(`Folder created. ${plural(d.moved, 'waiting timesheet')} moved into it.`), 50), kind2 === 'client' ? go('#office-folder-' + d.id) : cabinet(parent))));
}
// Many clients at once, pasted or typed, one on each line.
function manyClients() {
  if (!ready()) return;
  form('Add several clients', `<label class="f">First and last names, one on each line<textarea name="names" id="mc" rows="9" required placeholder="First Last&#10;First Last"></textarea></label><p class="sm mid">You can paste a list. “Last, First” is fine too. Names that already have a folder are skipped.</p>`, 'Create folders', async v => {
    data = clock(await api('POST', '/office/clients', { names: v.names.split(/\r?\n/) })); if (location.hash === '#office-clients') clients(); const { made, moved: m, skipped } = data, say = `${plural(made, 'client folder')} created.${m ? ` ${plural(m, 'waiting timesheet')} moved in.` : ''}`; if (!skipped.length) return toast(say);
    setTimeout(() => { dlg.innerHTML = `<h2>${say}</h2><p>${plural(skipped.length, 'name')} left out:</p><ul class="list">${skipped.map(x => `<li><span><b>${esc(x.name)}</b><br><span class="sm mid">${esc(x.why)}</span></span></li>`).join('')}</ul><div class="row"><button class="btn go" id="an">OK</button></div>`; dlg.showModal(); $('#an').onclick = () => dlg.close(); }, 60); });
}
function cabinet(id, type) {
  const g = id && F(id); if (!g) return location.hash === '#office-clients' ? clients() : go('#office-clients'); if (g.kind === 'client') return client(id, type); if (type && !['daily', 'weekly'].includes(type)) type = ''; const own = g ? inF(g.id) : [], up = []; for (let p = g; p; p = F(p.parent)) up.unshift(p);
  const crumb = `<nav class="crumb" aria-label="Folder path"><button class="link" data-a="to" data-v="">Clients</button>${up.map((f, i) => ` / ${i < up.length - 1 || type ? `<button class="link" data-a="to" data-v="${f.id}">${esc(f.name)}</button>` : `<b>${esc(f.name)}</b>`}`).join('')}${type ? ` / <b>${type === 'daily' ? 'Daily' : 'Weekly'} Timesheets</b>` : ''}</nav>`;
  const half = t => `<button class="fold" data-a="to" data-v="${g.id}-${t}">${ICON.folder}<span><b>${t === 'daily' ? 'Daily' : 'Weekly'} Timesheets</b><span class="sm mid">${plural(own.filter(r => r.type === t).length, 'file')}</span></span></button>`, uk = g && g.kind === 'unknown';
  const files = l => (l.length ? `<ul class="files">${l.map(r => `<li><button class="link fl" data-a="open" data-v="${r.id}">${ICON.file}<span>${esc(nameOf(r))}</span></button><span class="num">${S.dur(r.minutes)}</span><span class="tags">${uk ? `<span class="tag">${kind(r)}</span>` : ''}${tag(r.status)}${flags(r)}</span><span class="row"><button class="link" data-a="pdf" data-v="${r.id}">Preview PDF</button><button class="link" data-a="dl" data-v="${r.id}">Download</button><button class="link" data-a="mv" data-v="${r.id}">Move</button></span>${uk ? `<p class="note warn why"><span>${WHY(r)}</span><button class="btn sm" data-a="mv" data-v="${r.id}">Choose the client</button></p>` : ''}</li>`).join('')}</ul>` : '<p class="note">This folder is empty.</p>');
  const list2 = kids(g.id), tools = uk || type ? '' : `<div class="row"><button class="btn" data-a="ren">Rename or move folder</button><button class="btn" data-a="nf">New folder inside</button><button class="btn red" data-a="rm">Delete folder</button></div>`;
  const again = () => cabinet(id, type), sorted = l => [...l].sort(byDate);
  shell('clients', `<h1>${esc(g.name)}</h1>${crumb}${uk ? '<p class="mid">Timesheets land here when the client could not be identified. Nothing is lost: each one is saved and was emailed.</p>' : ''}${tools}
    ${type ? files(sorted(own.filter(r => r.type === type))) : uk ? files(sorted(own)) : `<div class="folds">${list2.map(f => foldCard(f)).join('')}${own.length ? half('weekly') + half('daily') : ''}</div>${!list2.length && !own.length ? '<p class="note">This folder is empty.</p>' : ''}`}`,
  { to: v => { filt = {}; go(v ? '#office-folder-' + v : '#office-clients'); }, mv: v => moveDialog(v, again), nf: () => folderDialog('custom', g.id), ...folderActs(g, again) });
}
function email() {
  const l = data.records, n = k => l.filter(r => r.mail.status === k).length, o = { failed: 0, pending: 1, sent: 2, delivered: 3 }, p = data.prefs, sel = filt.mail || '', L = [...l].filter(r => !sel || r.mail.status === sel).sort((a, b) => o[a.mail.status] - o[b.mail.status] || (a.submittedAt < b.submittedAt ? 1 : -1));
  const when = v => (v ? S.fmtStamp(v) : '<span class="mid">Not yet</span>'), okd = r => ['sent', 'delivered'].includes(r.mail.status);
  shell('me', `<h1>Email Delivery Status Settings</h1><div class="two even"><section class="card2"><h2>Where timesheets go</h2><p>Completed timesheets are emailed to <b>${esc(data.office)}</b>${p.copyTo ? `, with a copy to <b>${esc(p.copyTo)}</b>` : ''}, the moment they are submitted.</p><p class="mid sm">If email is down, the timesheet is already saved and the system tries again by itself. The main address is set on the server.</p></section>
    <section class="card2"><h2>What the statuses mean</h2><dl class="sm"><dt>Sent</dt><dd>Our email service accepted it.</dd><dt>Delivered</dt><dd>The service confirmed it reached the mailbox.</dd><dt>Pending</dt><dd>Waiting, and will be tried again.</dd><dt>Failed</dt><dd>Stopped trying, or it was returned.</dd></dl></section></div>
    <div class="stats">${Object.keys(MAIL).map(k => `<button class="stat ${n(k) && MAIL[k][1] !== 'ok' ? MAIL[k][1] : ''}" data-a="only" data-v="${k}" aria-pressed="${sel === k}"><b class="num">${n(k)}</b><span>${MAIL[k][0]}</span></button>`).join('')}</div>
    <section class="sec"><div class="row sp"><h2>Delivery history${sel ? `: ${MAIL[sel][0]}` : ''}</h2><span class="row">${sel ? '<button class="link" data-a="only" data-v="">Show all</button>' : ''}${unsent() ? '<button class="btn sm" data-a="retry">Retry all that did not send</button>' : ''}</span></div>
    ${L.length ? `<table class="grid"><thead><tr><th>Timesheet</th><th>Status</th><th>Sent</th><th>Delivered</th><th>Tries</th><th>Error</th><th></th></tr></thead><tbody>${L.map(r => `<tr data-a="open" data-v="${r.id}">${td('Timesheet', `<span><button class="link">${esc(r.client)}</button><br><span class="sm">${kind(r)}, ${r.dates}<br>${r.no}</span></span>`)}${td('Status', `<span class="tag ${MAIL[r.mail.status][1]}">${MAIL[r.mail.status][0]}</span>`)}${td('Sent', okd(r) ? when(r.mail.at) : when(), 'sm')}${td('Delivered', r.mail.deliveredAt ? when(r.mail.deliveredAt) : '<span class="mid">Not confirmed</span>', 'sm')}${td('Tries', r.mail.attempts)}${td('Error', okd(r) ? '<span class="mid">None</span>' : `<span>${esc(r.mail.error || 'Waiting to send')}${r.mail.status === 'pending' && r.mail.nextAt ? `<br>Next try ${S.fmtStamp(r.mail.nextAt)}` : ''}</span>`, 'sm')}<td><button class="link" data-a="again" data-v="${r.id}">${okd(r) ? 'Send again' : 'Retry now'}</button></td></tr>`).join('')}</tbody></table>` : '<p class="note">Nothing here.</p>'}</section>
    <section class="card2"><h2>Notification preferences</h2>${user.manager ? `<form data-s="prefs" class="stack"><label class="f">Send a copy to<select name="copyTo"><option value="">No copy</option>${user.addresses.filter(e => e !== data.office).map(e => `<option ${e === p.copyTo ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" name="urgent" ${p.urgent ? 'checked' : ''}><span>Mark the email as important when a caregiver reports a concern</span></label><label class="ck"><input type="checkbox" name="alerts" ${p.alerts ? 'checked' : ''}><span>Show an alert in this portal when an email has not been sent</span></label><button class="btn go">Save preferences</button></form>` : '<p class="mid">Only a lead administrator can change these.</p>'}</section>`,
  { only: k => { filt = k && k !== sel ? { mail: k } : {}; email(); }, prefs: (v, f) => later(f.querySelector('.btn'), async () => { data = clock(await api('PUT', '/office/prefs', { copyTo: v.copyTo, urgent: !!v.urgent, alerts: !!v.alerts })); email(); }, 'Preferences saved.'),
    retry: (_, b) => later(b, async () => { for (const r of data.records.filter(x => !okd(x))) { const x = await api('POST', `/office/subs/${r.id}/email`); if (!['sent', 'delivered'].includes(x.mail.status)) break; } await reload(); email(); const left = unsent(); toast(left ? `${plural(left, 'email')} still not sending. The system will keep trying.` : 'All sent.'); }),
    again: (id, b) => { const go2 = () => later(b, async () => { const x = await api('POST', `/office/subs/${id}/email`); await reload(); email(); toast(['sent', 'delivered'].includes(x.mail.status) ? 'Sent.' : 'Still not sending. It will keep trying.'); }); okd(data.records.find(r => r.id === id)) ? ask('Send this email again?', 'The office already received this timesheet. This sends a second copy.', 'Send again', go2) : go2(); } });
}
function record(s, link) {
  view = 'office'; sheet = null; const cur = data.records.find(r => r.id === s.id) || s, D = s.data, G = s.signed || D, other = !!s.signed && S.changes(s.type, G, D).length > 0, k = s.decision, T = s.type, can = s.status === 'submitted', upd = (path, body3, msg) => async () => { const x = await api('POST', `/office/subs/${s.id}/${path}`, body3); await reload(); record(x, x.link); if (msg) toast(msg); };
  shell('all', `<button class="link" data-a="back">Back</button><div class="two rec"><div>${paper(s.signed ? { type: T, data: s.signed } : s)}</div><div class="stack"><div><h1>${esc(D.client)}</h1><p class="mid">${kind(s)} timesheet by ${esc(D.caregiver)}, ${s.dates}</p></div><div class="tags">${tag(s.status)}${mailTag(s.mail)}${flags(cur)}</div>
    <div class="row"><button class="btn go" data-a="pdf" data-v="${s.id}">Open or print PDF</button><button class="btn" data-a="dl" data-v="${s.id}">Download PDF</button></div>
    <dl><dt>${other ? 'Hours for payroll' : 'Total hours'}</dt><dd class="num">${S.totalText(S.totalMin(T, D))}</dd>${other ? `<dt>Hours signed</dt><dd class="num">${S.totalText(S.totalMin(T, G))}</dd>` : ''}<dt>Submitted</dt><dd>${S.fmtStamp(s.submittedAt)}</dd><dt>Submission ID</dt><dd class="num">${s.no}</dd><dt>PDF file</dt><dd>${esc(s.fileName)}</dd><dt>Folder</dt><dd><button class="link" data-a="fold">${esc(trail(F(cur.clientId)))}</button> <button class="link" data-a="mv">Move</button></dd>${k ? `<dt>${k.action === 'approved' ? 'Approved' : 'Returned'}</dt><dd>${esc(k.by)}, ${S.fmtStamp(k.at)}${k.reason ? `<br>${esc(k.reason)}` : ''}</dd>` : ''}</dl>
    ${F(cur.clientId).kind === 'unknown' ? `<div class="note warn">${WHY(cur)}<br><button class="btn sm" data-a="mv">Choose the client</button></div>` : ''}${cur.overlap ? '<p class="note warn">This caregiver has another timesheet covering some of the same hours. Please check both.</p>' : ''}
    ${other ? `<div class="note"><b>Hours for payroll</b><ul>${S.worked(D).map(i => `<li>${S.dayName(S.dateOf(T, D, i))}, ${S.fmtUS(S.dateOf(T, D, i))}: ${D.days[i].shifts.map(S.shiftText).join(', ')}, <b>${S.dur(S.dayMin(T, D, i))}</b></li>`).join('')}</ul>The PDF shows the timesheet as it was signed.</div>` : ''}
    ${s.entered ? `<div class="note"><b>Entered by the office: ${esc(s.entered.by)}</b>, ${S.fmtStamp(s.entered.at)}<br>Reason: ${esc(s.entered.reason)}<br>Not signed electronically by the caregiver or the client.</div>` : ''}
    ${s.versions.length > 1 ? `<div><b>Versions</b><ul class="list">${s.versions.map(v => `<li><span>Version ${v.version}, ${S.fmtStamp(v.submittedAt)}</span>${v.id === s.id ? '<b>Showing</b>' : `<button class="link" data-a="open" data-v="${v.id}">Open</button>`}</li>`).join('')}</ul></div>` : ''}
    ${s.status !== 'replaced' ? `<div class="row">${can ? '<button class="btn" data-a="ok">Approve hours</button>' : ''}<button class="btn" data-a="fixit">Correct this timesheet</button>${can ? `<button class="btn ${s.entered ? '' : 'red'}" data-a="ret">${s.entered ? 'Send for signatures' : 'Request a correction'}</button>` : ''}</div><p class="sm mid">“Correct” lets you fix it here. ${can && s.entered ? '“Send for signatures” makes a private link so the caregiver and client can check it and sign.' : can ? '“Request a correction” sends it back so the caregiver and client can sign again.' : s.status === 'returned' ? 'The caregiver’s link will stop working.' : 'The hours will need approval again.'}</p>` : ''}
    ${can ? `<form data-s="ret" class="stack" id="rf" hidden><label class="f">${s.entered ? 'Message to the caregiver' : 'What needs to change?'}<textarea name="reason" id="rr" maxlength="500" required>${s.entered ? 'Please check this timesheet and sign it. The client needs to sign too.' : ''}</textarea></label><button class="btn red">${s.entered ? 'Create signing link' : 'Create correction link'}</button></form>` : ''}
    ${s.status === 'returned' ? (link ? `<div class="note"><b>Send this private link to the caregiver.</b> It opens only this timesheet, for 7 days. The original stays on file.<label class="f">Correction link<input id="lnk" readonly value="${esc(link)}"></label><div class="row"><button class="btn" data-a="copy">Copy link</button>${H.demo ? '<button class="btn" data-a="try">Open it as the caregiver</button>' : ''}</div></div>` : '<div class="note">Waiting for the caregiver’s correction. <button class="link" data-a="link">Make a new correction link</button></div>') : ''}
    <section><h2>Signatures</h2><div class="sigs">${sigPair(G)}</div>${S.worked(G).map(i => { const w = S.dateOf(T, G, i); return `<div class="dayn sm"><b>${S.dayName(w)}, ${S.fmtUS(w)}, ${S.dur(S.dayMin(T, G, i))}</b>${daySigs(T, G, i)}</div>`; }).join('')}</section>${s.status !== 'replaced' ? `<section class="sec"><button class="btn red" data-a="del" data-v="${s.id}">Delete this timesheet</button></section>` : ''}</div></div>`,
  { back: () => (moved && !H.demo ? history.back() : go('#office-folder-' + cur.clientId)), dl: (v, b) => openPdf(v, b, true), fold: () => go('#office-folder-' + cur.clientId), mv: () => moveDialog(s.id, () => record(s, link)), fixit: () => go('#office-fix-' + s.id), del: id => delSheet(id, () => go('#office-all')), ok: (_, b) => busy(b, upd('approve', {}, 'Hours approved.')), link: (_, b) => busy(b, upd('link', {})),
    ret: (v, f) => { if (f.tagName !== 'FORM') { $('#rf').hidden = false; $('#rr').focus(); return; } busy(f.querySelector('button'), upd('return', { reason: v.reason })); },
    copy: () => { const i = $('#lnk'); i.focus(); i.select(); const old = () => { let ok = false; try { ok = document.execCommand('copy'); } catch {} toast(ok ? 'Link copied.' : 'Press Ctrl+C or Command+C to copy.'); }; if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(() => toast('Link copied.'), old); else old(); }, try: () => H.openLink(link) });
}
function setup(s) {
  user.addresses = s.email.recovery;
  const em = v => `<label class="f">Password reset email<select name="email">${s.email.recovery.map(e => `<option ${e === v ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>`, lead = c => `<label class="ck"><input type="checkbox" name="manager" ${c ? 'checked' : ''}><span>Lead administrator (manages accounts and exports)</span></label>`;
  const put = (path, m, v, f, msg) => later(f.querySelector('.btn'), async () => setup(await api(m, path, v)), msg);
  shell('me', `<h1>Account</h1><div class="two even"><section class="stack"><h2>My password</h2><form data-s="pw" class="stack">${pwField('Current password', 'current', 'current-password')}${pwField('New password (at least 10 characters)', 'next', 'new-password', 'minlength="10"')}<button class="btn">Change password</button></form>
    <h2>Two-step sign-in</h2><div id="two">${s.user.twoStep ? '<p class="note ok">On. Signing in asks for a code from your phone.</p>' : '<p class="mid">Recommended. Adds a code from an authenticator app when you log in, so a stolen password is not enough.</p><br><button class="btn" data-a="two">Turn on two-step sign-in</button>'}</div></section>
    <section class="stack"><h2>Administrators</h2>${s.admins ? `<div>${s.admins.map(a => `<details class="dayn"><summary><b>${esc(a.name)}</b> <span class="mid">${esc(a.username)}</span> ${a.active ? '' : '<span class="tag bad">Off</span>'}${a.manager ? '<span class="tag">Lead</span>' : ''}</summary>${a.username === s.user.username ? '<p class="mid">This is you. Another lead administrator can change your account.</p>' : `<form data-s="upd" class="stack"><input type="hidden" name="id" value="${a.id}">${lead(a.manager)}<label class="ck"><input type="checkbox" name="active" ${a.active ? 'checked' : ''}><span>Can sign in</span></label><label class="f">New temporary password (leave blank to keep)<input name="password" autocomplete="off" minlength="10"></label><button class="btn">Save</button></form>`}</details>`).join('')}</div>
      <details><summary class="btn">Add an administrator</summary><form data-s="add" class="stack"><br><label class="f">Full name<input name="name" maxlength="80" required></label><label class="f">User ID<input name="username" autocapitalize="none" autocomplete="off" required></label>${em()}<label class="f">Temporary password<input name="password" autocomplete="off" minlength="10" required></label>${lead(false)}<button class="btn">Add administrator</button></form></details>` : '<p class="mid">Only a lead administrator can manage accounts.</p>'}
    <h2>Activity log</h2><div class="log">${s.log.map(x => `<div class="dayn sm"><b>${esc(x.action)}</b><span class="mid">${x.name ? esc(x.name) : 'Public form'}${x.target ? ', ' + esc(x.target) : ''}, ${S.fmtStamp(x.at)}</span></div>`).join('')}</div></section></div>`,
  { pw: (v, f) => later(f.querySelector('.btn'), async () => { await api('POST', '/password', v); f.reset(); }, 'Password changed.'), add: (v, f) => put('/office/admins', 'POST', { ...v, manager: !!v.manager }, f, 'Administrator added.'), upd: (v, f) => put('/office/admins/' + v.id, 'PUT', { manager: !!v.manager, active: !!v.active, password: v.password }, f, 'Saved.'),
    two: (_, b) => busy(b, async () => { const t = await api('POST', '/office/2step/start'); $('#two').innerHTML = `<p>Scan this with an authenticator app, then enter the 6-digit code it shows.</p>${t.qr ? `<img class="qr" src="${esc(t.qr)}" alt="Code to scan with an authenticator app">` : ''}<p class="sm">Or type this key: <span class="key">${esc(t.key)}</span></p><form data-s="code" class="stack"><label class="f">6-digit code<input name="code" inputmode="numeric" required></label><button class="btn">Turn on</button></form>`; }),
    code: (v, f) => put('/office/2step/confirm', 'POST', v, f, 'Two-step sign-in is on.') });
}
function profile(s) {
  user.addresses = s.email.recovery;
  shell('me', `<h1>Profile</h1><section class="card2 narrow"><form data-s="me" class="stack"><label class="f">Name<input name="name" maxlength="80" value="${esc(s.user.name)}" required autocomplete="name"></label><label class="f">User ID<input value="${esc(s.user.username)}" readonly></label><label class="f">Role<input value="${s.user.manager ? 'Lead administrator' : 'Administrator'}" readonly></label><label class="f">Recovery email<select name="email">${s.email.recovery.map(e => `<option ${e === s.user.email ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label><p class="sm mid">To change your user ID, use “Need help signing in?” on the Login page.</p><div class="row"><button class="btn go">Save profile</button><button type="button" class="btn" data-a="acc">Password and security</button></div></form></section>`,
  { acc: () => go('#office-setup'), me: (v, f) => later(f.querySelector('.btn'), async () => { const x = await api('PUT', '/office/profile', v); user = x.user; who(); profile(x); }, 'Profile saved.') });
}
async function officeRoute(h, auto) { // auto: the page is bringing itself up to date. A person's own click always goes through
  const off = () => auto && (location.hash.slice(1) !== h || !still());
  if (!user) return signIn(); if (user.mustChange) return changePassword();
  const p = h.replace(/^office-?/, ''), m = /^(rec|folder|fix|cg)-([0-9a-f-]{36})(?:-(daily|weekly|all|search|caregivers))?$/.exec(p); await reload(); if (off()) return; // someone began typing or went elsewhere
  const ad = /^add-(daily|weekly)-([0-9a-f-]{36})$/.exec(p); if (ad) return addSheet(ad[2], ad[1]);
  const py = /^payroll(?:-(history|\d{4}-\d\d-\d\d))?$/.exec(p); if (py) { await paying; return payroll(py[1]); }
  if (m && m[1] === 'fix') return correct(await api('GET', '/office/subs/' + m[2]));
  if (m && m[1] === 'rec') { const x = await api('GET', '/office/subs/' + m[2]); return off() ? undefined : record(x); } if (m && m[1] === 'cg') return caregiver(m[2]); if (m) return cabinet(m[2], m[3]);
  if (['daily', 'weekly', 'all', 'search'].includes(p)) return list(p);
  if (p === 'backups') return backupPage();
  if (['setup', 'profile', 'email'].includes(p)) { const s = await api('GET', '/office/settings'); user.addresses = s.email.recovery; return p === 'setup' ? setup(s) : p === 'profile' ? profile(s) : email(); }
  return ({ clients, caregivers, tracker, folders: clients, bin: recycle }[p] || dashboard)();
}

// ---- where to go ----
let at = null;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
async function route() {
  if (leave && location.hash !== at && !(await leave())) { history.replaceState(null, '', at); return; }
  leave = null; at = location.hash; const h = at.slice(1), rs = /^reset-([\w-]+)$/.exec(h), fx = /^fix-([0-9a-f-]{36})-([\w-]+)$/.exec(h);
  document.querySelectorAll('#nl a').forEach(a => a.classList.toggle('on', a.id === 'nt')); $('#nl').classList.remove('on');
  try {
    if (rs && !H.local) reset(rs[1]); else if (H.local && !['daily', 'weekly'].includes(h)) landing(); else if (h === 'forgot') forgot(); else if (/^office/.test(h)) await officeRoute(h);
    else if (fx) { H.keepNow('fix', { id: fx[1], key: fx[2] }); history.replaceState(null, '', at = '#fix'); await openForm('fix'); } else if (['daily', 'weekly', 'fix'].includes(h)) await openForm(h); else landing();
    if (view !== 'office' || /rec-|folder-|cg-/.test(h)) top(); else scrollTo(0, 0);
  } catch (e) { if (!(e.status === 401 || e.mustChange)) show(`<div class="stack"><p class="note bad">${esc(e.message)}</p><div class="row"><button class="btn" data-a="again">Try again</button><button class="btn" data-a="home">Back to Timesheets</button></div></div>`, { again: () => route(), home }); }
}
let moved = false; addEventListener('hashchange', () => { moved = true; route(); }); // Back only goes back inside this website
$('#menu').onclick = () => { const o = $('#nl').classList.toggle('on'); $('#menu').setAttribute('aria-expanded', o); };
document.querySelectorAll('.site a').forEach(a => { a.addEventListener('click', e => { if (a.id === 'nt') { e.preventDefault(); go('#timesheets'); } else if (H.other) { e.preventDefault(); H.other(a.textContent.trim()); } }); });
// Every open office page keeps itself up to date: a change made on any phone or computer shows here within seconds.
// It waits while someone is typing, choosing or reading a pop-up, so nothing they are doing is lost.
let drawn = '', pulsing = false;
const still = () => view === 'office' && !dlg.open && !main.inert && !leave && !document.hidden && !main.querySelector('#rf:not([hidden]),#lnk') && !(document.activeElement && main.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName));
const LIVE = /^#office(-(clients|folders|caregivers|tracker|daily|weekly|all|search|email|bin|payroll.*|folder-.*|rec-.*))?$/;
async function news() {
  if (H.demo || H.local || pulsing || !user || user.mustChange || document.hidden || view !== 'office') return; pulsing = true;
  try {
    const { v } = await api('GET', '/office/pulse'), h = location.hash; if (v === drawn || !LIVE.test(h) || !still()) return;
    const rec = /^#office-rec-(.{36})/.exec(h), row = () => rec && JSON.stringify(data.records.find(r => r.id === rec[1])), was = row(); quiet = true; if (rec) { await reload(); if (!row()) { toast('This timesheet was deleted.'); go('#office-all'); return; } if (row() === was) { drawn = data.pulse; return; } }
    const y = scrollY; await officeRoute(h.slice(1), true); if (location.hash === h) scrollTo(0, y);
  } catch {} finally { quiet = false; pulsing = false; }
}
setInterval(news, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) news(); });
H.route = route; H.go = go; H.toast = toast; H.park = () => { document.body.classList.remove('portal', 'nav'); sheet = null; leave = null; view = 'parked'; acts = {}; onInput = null; }; H.user = u => { user = u; who(); };
H.current = () => ({ sheet, openDay, view, user, redraw: d => { if (d !== undefined) openDay = d; editor(); changed(); } });
if (!H.demo) api('GET', '/me').then(r => { user = r.user || null; who(); }, () => {}).then(route);
}
