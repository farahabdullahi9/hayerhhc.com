"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// ../server/public/sheet.js
var require_sheet = __commonJS({
  "../server/public/sheet.js"(exports2, module2) {
    (function(root, make) {
      if (typeof module2 === "object" && module2.exports) module2.exports = make();
      else root.Sheet = make();
    })(typeof self !== "undefined" ? self : exports2, function() {
      "use strict";
      const TZ = "America/New_York";
      const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const GROUPS = [
        ["Personal care & hygiene", [
          ["bath", "Bathing assistance (bed bath, tub bath, or shower)"],
          ["groom", "Grooming (hair, oral, skin, nails, shaving)"],
          ["dress", "Dressing assistance"],
          ["meds", "Medication reminders"],
          ["hygiene", "Other personal care / hygiene"]
        ]],
        ["Elimination", [
          ["toilet", "Toileting, incontinence & perineal care"],
          ["cath", "Catheter care & drainage bag"],
          ["bowel", "Record bowel movements"]
        ]],
        ["Mobility & activity", [
          ["turn", "Turning, positioning & dangling"],
          ["transfer", "Transfers & ambulation"],
          ["walk", "Mobility / walking assistance"],
          ["rom", "Range-of-motion exercises"],
          ["equip", "Equipment care"]
        ]],
        ["Household tasks", [
          ["bed", "Make bed"],
          ["linen", "Change linen"],
          ["house", "Light housekeeping"],
          ["laundry", "Laundry"]
        ]],
        ["Nutrition", [
          ["meal", "Meal setup"],
          ["cook", "Meal preparation"],
          ["feed", "Assistance with feeding"]
        ]],
        ["Companionship & other", [["company", "Companionship"], ["other", "Other"]]]
      ];
      const TASK_IDS = GROUPS.flatMap((g) => g[1].map((t) => t[0]));
      const TASK_NAME = Object.fromEntries(GROUPS.flatMap((g) => g[1]));
      const CONCERNS = [
        "Fall or injury",
        "Hospitalization",
        "Change in condition",
        "Medication concern",
        "Schedule change or cancellation",
        "Safety or home concern",
        "Other"
      ];
      const NOTICES = [
        "Please notify the office at 216-290-6800 of any changes, including hospitalizations, falls, schedule changes, or cancellations.",
        "Submit one separate timesheet for each client.",
        "Timesheets are due every Monday by 12:00 PM (noon), without exception.",
        "Note: Supervisor approval confirms the hours worked. Unauthorized hours or shifts will not be paid. Contact the office with any questions or concerns."
      ];
      const STATEMENT = "By signing this form, you acknowledge that all marked services have been rendered.";
      const MAX = { notes: 1500, comments: 600, break: 720, concern: 1e3, name: 80, other: 160, shifts: 4, points: 6e3, week: 1200 };
      const said = (data) => (data.comments || "").trim();
      const weekText = (data) => {
        const days = data.days.filter((d) => d.on);
        return [...new Set(days.map((d) => d.notes.trim()))].reduce((n, t) => n + t.length, 0) + days.reduce((n, d) => n + d.concernText.trim().length, said(data).length);
      };
      const addDays = (d, n) => {
        const x = /* @__PURE__ */ new Date(d + "T00:00:00Z");
        x.setUTCDate(x.getUTCDate() + n);
        return x.toISOString().slice(0, 10);
      };
      const weekday = (d) => (/* @__PURE__ */ new Date(d + "T00:00:00Z")).getUTCDay();
      const weekOf = (d) => addDays(d, -weekday(d));
      const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(/* @__PURE__ */ new Date(d + "T00:00:00Z")) && addDays(d, 0) === d;
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      const local = (ms) => {
        const p = {};
        parts.formatToParts(new Date(ms)).forEach((x) => {
          p[x.type] = x.value;
        });
        return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
      };
      const moment = (date, time2) => {
        const want = Date.parse(`${date}T${time2}:00Z`);
        let ms = want;
        for (let i = 0; i < 2; i++) {
          const l = local(ms);
          ms += want - Date.parse(`${l.date}T${l.time}:00Z`);
        }
        return ms;
      };
      const fmtDate = (d, o) => (/* @__PURE__ */ new Date(d + "T00:00:00Z")).toLocaleDateString("en-US", Object.assign({ timeZone: "UTC", month: "short", day: "numeric" }, o));
      const fmtUS = (d) => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;
      const fmtTime = (t) => {
        if (!t) return "";
        const h = +t.slice(0, 2);
        return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? "AM" : "PM"}`;
      };
      const fmtStamp = (iso) => new Date(iso).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " ET";
      const emptyDay = (on) => ({ on, shifts: [{ in: "", out: "", next: false }], tasks: [], other: "", notes: "", concerns: [], concernText: "", cgSig: null, clSig: null });
      const empty = (type, start) => ({ caregiver: "", client: "", start: start || "", end: type === "weekly" && start ? addDays(start, 6) : "", comments: "", cgSig: null, clSig: null, days: type === "weekly" ? DAYS.map(() => emptyDay(false)) : [emptyDay(true)] });
      const dateOf = (type, data, i) => !data.start ? "" : type === "weekly" ? addDays(data.start, i) : data.start;
      const slots = (type, data) => type === "daily" ? 1 : !data.start || !data.end ? 0 : Math.max(0, Math.min(7, Math.round((Date.parse(data.end) - Date.parse(data.start)) / 864e5) + 1));
      const slotName = (type, data, i) => {
        const d = dateOf(type, data, i);
        return d ? dayName(d) : DAYS[i];
      };
      const dayName = (d) => d ? DAYS[weekday(d)] : "";
      const span = (date, s) => {
        if (!date || date < "2000" || date > "2100" || !s.in || !s.out || !s.next && s.out <= s.in || s.next && s.out > s.in) return null;
        return [moment(date, s.in), moment(s.next ? addDays(date, 1) : date, s.out), ...s.brk ? [s.brk] : []];
      };
      const paid = (x) => Math.max(0, Math.round((x[1] - x[0]) / 6e4) - (x[2] || 0));
      const shiftMin = (date, s) => {
        const x = span(date, s);
        return x ? paid(x) : 0;
      };
      const dayBreak = (d) => d.shifts.reduce((n, s) => n + (s.brk || 0), 0);
      const dayMin = (type, data, i) => data.days[i].shifts.reduce((n, s) => n + shiftMin(dateOf(type, data, i), s), 0);
      const worked = (data) => data.days.flatMap((d, i) => d.on ? [i] : []);
      const totalMin = (type, data) => worked(data).reduce((n, i) => n + dayMin(type, data, i), 0);
      const dur = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
      const dec = (m) => (m / 60).toFixed(2);
      const totalText = (m) => dur(m);
      const oneDay = (data, i) => ({ ...empty("daily", addDays(data.start, i)), caregiver: data.caregiver, client: data.client, comments: data.comments || "", cgSig: data.cgSig, clSig: data.clSig, days: [data.days[i]] });
      const noteLines = (type, data) => {
        const one = (v) => v.trim().replace(/\s+/g, " "), out = [], on = worked(data);
        on.forEach((i) => {
          const d = data.days[i], n = type === "daily" ? "Notes" : slotName(type, data, i), t = [type === "weekly" && d.tasks.includes("other") ? "Other task: " + one(d.other) + "." : "", one(d.notes)].filter(Boolean).join(" "), same = t && out.find((x) => x.t === t && !x.c);
          if (same) same.n.push(n);
          else if (t) out.push({ n: [n], t });
          if (d.concerns.length) out.push({ n: [type === "daily" ? "" : n].filter(Boolean), t: `CONCERN REPORTED. ${d.concerns.join(", ")}: ${one(d.concernText)}`, c: true });
        });
        if (said(data)) out.push({ n: ["Additional comments"], t: one(said(data)) });
        return out.map((x) => ({ ...x, n: x.n.length > 1 && x.n.length === on.length ? "All days" : x.n.length > 2 ? x.n.map((v) => v.slice(0, 3)).join(", ") : x.n.join(", ") }));
      };
      const signedAt = (data, f) => {
        const l = worked(data).map((i) => data.days[i][f]).filter(Boolean).map((x) => x.at).filter(Boolean).sort(), a = l[0] || data[f] && data[f].at, z = l[l.length - 1] || a;
        return !a ? "" : fmtStamp(a) === fmtStamp(z) ? fmtStamp(a) : local(Date.parse(a)).date === local(Date.parse(z)).date ? `${fmtStamp(a).replace(" ET", "")} to ${fmtTime(local(Date.parse(z)).time)} ET` : `${fmtStamp(a)} to ${fmtStamp(z)}`;
      };
      const spans = (type, data) => worked(data).flatMap((i) => data.days[i].shifts.map((s) => span(dateOf(type, data, i), s)).filter(Boolean));
      const overlap = (a, b) => a.some((x) => b.some((y) => x[0] < y[1] && y[0] < x[1]));
      const datesText = (type, data) => !data.start ? "" : type === "daily" || !data.end ? fmtUS(data.start) : `${fmtUS(data.start)} to ${fmtUS(data.end)}`;
      const shiftText = (s) => `${fmtTime(s.in)} to ${fmtTime(s.out)}${s.next ? " (next day)" : ""}${s.brk ? `, ${s.brk} min break` : ""}`;
      const fp = (s) => {
        let a = 2166136261, b = 461845907;
        for (let i = 0; i < s.length; i++) {
          a = Math.imul(a ^ s.charCodeAt(i), 16777619);
          b = Math.imul(b ^ s.charCodeAt(i), 1540483477) ^ b >>> 13;
        }
        return (a >>> 0).toString(16) + (b >>> 0).toString(16);
      };
      const dayKey = (type, data, i) => {
        const d = data.days[i];
        return fp(JSON.stringify([data.caregiver.trim(), data.client.trim(), dateOf(type, data, i), d.shifts.map((s) => [s.in, s.out, !!s.next, ...s.brk ? [s.brk] : []]), TASK_IDS.filter((t) => d.tasks.includes(t)), d.other.trim(), d.notes.trim(), CONCERNS.filter((c) => d.concerns.includes(c)), d.concernText.trim(), ...said(data) ? [said(data)] : []]));
      };
      const dropStale = (type, data) => {
        let n = 0;
        for (const [f, name] of [["cgSig", data.caregiver], ["clSig", data.client]]) {
          if (data[f] && nameKey(data[f].who || "") !== nameKey(name)) {
            data[f] = null;
            n++;
          }
          data.days.forEach((d, i) => {
            if (d[f] && (!data[f] || d[f].h !== dayKey(type, data, i))) {
              d[f] = null;
              n++;
            }
          });
        }
        return n;
      };
      const ended = (type, data, i, nowMs) => data.days[i].shifts.every((s) => {
        const x = span(dateOf(type, data, i), s);
        return x && x[1] <= nowMs + 6e4;
      });
      const late = (date, signedMs) => {
        let n = 0;
        for (let d = addDays(date, 1), end = local(signedMs).date; d <= end && n < 9; d = addDays(d, 1)) if (weekday(d) % 6) n++;
        return n > 3;
      };
      const str = (v, n) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, n) : "";
      const time = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : "";
      const cleanSig = (raw, prev, role, name, iso) => {
        if (!raw || typeof raw !== "object" || raw.typed !== true && !Array.isArray(raw.s)) return null;
        const s = { role, by: name.trim(), who: name.trim(), s: null };
        if (nameKey(raw.who || "") !== nameKey(name)) return null;
        if (role === "client" && raw.role === "representative") {
          s.role = "representative";
          s.by = str(raw.by, MAX.name).trim();
        }
        if (!s.by) return null;
        if (raw.typed === true) {
          s.typed = true;
          s.at = prev && prev.at && prev.typed && prev.role === s.role && prev.by === s.by ? prev.at : iso;
          return s;
        }
        s.s = raw.s.slice(0, 200).filter(Array.isArray).map((l) => l.slice(0, 2 * MAX.points).map((v) => Math.max(0, Math.min(1e3, Math.round(+v) || 0)))).filter((l) => l.length >= 4 && l.length % 2 === 0);
        const n = s.s.reduce((a, l) => a + l.length / 2, 0);
        if (n < 8 || n > MAX.points) return null;
        const same = prev && prev.at && !prev.typed && JSON.stringify([prev.role, prev.by, prev.s]) === JSON.stringify([s.role, s.by, s.s]);
        s.at = same ? prev.at : iso;
        return s;
      };
      const inkBox = (lines) => {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
        lines.forEach((l) => {
          for (let i = 0; i < l.length; i += 2) {
            a = Math.min(a, l[i]);
            c = Math.max(c, l[i]);
            b = Math.min(b, l[i + 1]);
            d = Math.max(d, l[i + 1]);
          }
        });
        const w = Math.max(420, c - a + 40), h = Math.max(150, d - b + 40);
        return [(a + c - w) / 2, (b + d - h) / 2, w, h];
      };
      const inkPath = (lines) => lines.map((l) => {
        let d = `M${l[0]} ${l[1]}`;
        const n = l.length;
        if (n < 6) return d + `L${l[n - 2]} ${l[n - 1]}`;
        for (let i = 2; i < n - 2; i += 2) d += `Q${l[i]} ${l[i + 1]} ${(l[i] + l[i + 2]) / 2} ${(l[i + 1] + l[i + 3]) / 2}`;
        return d + `L${l[n - 2]} ${l[n - 1]}`;
      }).join("");
      const clean = (type, raw, prev, iso) => {
        raw = raw && typeof raw === "object" ? raw : {};
        prev = prev || empty(type);
        const day = (v) => isDate(str(v, 10)) ? v : "", start = day(raw.start), end = type === "weekly" ? day(raw.end) : "", caregiver = str(raw.caregiver, MAX.name), client = str(raw.client, MAX.name), n = slots(type, { start, end });
        const has = (a, all) => all.filter((x) => Array.isArray(a) && a.includes(x));
        const data = {
          caregiver,
          client,
          start,
          end,
          comments: str(raw.comments, MAX.comments),
          cgSig: null,
          clSig: null,
          days: prev.days.map((p, i) => {
            const r = Array.isArray(raw.days) && raw.days[i] || {}, sh = (Array.isArray(r.shifts) ? r.shifts : []).slice(0, MAX.shifts).map((s) => ({ in: time(s && s.in), out: time(s && s.out), next: !!(s && s.next === true), ...s && s.brk > 0 && Number.isFinite(+s.brk) ? { brk: Math.max(1, Math.min(MAX.break, Math.round(+s.brk))) } : {} }));
            const tasks = has(r.tasks, TASK_IDS);
            return {
              on: type === "daily" || r.on === true && i < n,
              shifts: sh.length ? sh : emptyDay().shifts,
              tasks,
              other: tasks.includes("other") ? str(r.other, MAX.other) : "",
              notes: str(r.notes, MAX.notes),
              concerns: has(r.concerns, CONCERNS),
              concernText: str(r.concernText, MAX.concern),
              cgSig: null,
              clSig: null
            };
          })
        };
        for (const [f, role, name] of [["cgSig", "caregiver", caregiver], ["clSig", "client", client]]) {
          const top = data[f] = cleanSig(raw[f], prev[f], role, name, iso), kept = top && prev[f] && prev[f].at === top.at;
          data.days.forEach((d, i) => {
            const r = Array.isArray(raw.days) && raw.days[i] && raw.days[i][f], p = prev.days[i][f];
            if (!top || !d.on || !r || !ended(type, data, i, Date.parse(iso))) return;
            d[f] = kept && p && p.h === r.h ? p : { h: str(r.h, 20), role: top.role, by: top.by, at: iso };
          });
        }
        dropStale(type, data);
        return data;
      };
      const altered = (type, data, i) => {
        const s = data.days[i].cgSig;
        return !!(data.days[i].on && s && s.h && s.h !== dayKey(type, data, i));
      };
      const officeFix = (type, raw, from, iso) => {
        const data = clean(type, raw, from[0], iso), used = /* @__PURE__ */ new Set(), days = from.flatMap((d) => d.days).filter((d) => d.on && d.cgSig && d.clSig);
        data.cgSig = from[0].cgSig;
        data.clSig = from[0].clSig;
        data.days.forEach((d, i) => {
          d.cgSig = d.clSig = null;
          const r = raw && Array.isArray(raw.days) && raw.days[i], h = r && r.cgSig && r.cgSig.h, p = d.on && h && !used.has(h) && days.find((x) => x.cgSig.h === h);
          if (p) {
            used.add(h);
            d.cgSig = p.cgSig;
            d.clSig = p.clSig;
          }
        });
        return finalData(type, data);
      };
      const officeEntry = (type, raw, iso) => {
        const d = clean(type, { ...raw && typeof raw === "object" ? raw : {}, cgSig: null, clSig: null }, null, iso);
        return finalData(type, d);
      };
      const officeProblems = (type, data, nowMs) => problems(type, data, nowMs).filter((p) => !/Sig$/.test(p.field)).map((p) => ({ ...p, msg: p.msg.replace("Sign and submit after it ends", "Save it after it ends") }));
      const clash = (list, data, type) => {
        const days = worked(data).map((i) => dateOf(type, data, i)), hits = list.filter((r) => r.status !== "replaced" && r.days.some((d) => days.includes(d))).map((r) => ({ ...r, same: r.days.filter((d) => days.includes(d)) }));
        return { twin: hits.find((r) => nameKey(r.caregiver) === nameKey(data.caregiver)), other: hits.find((r) => nameKey(r.caregiver) !== nameKey(data.caregiver)) };
      };
      const clashText = (r, twin) => `${twin ? "Not saved: this client already has" : "This client already has"} a ${r.type === "weekly" ? "Weekly" : "Daily"} Timesheet from ${r.caregiver} for ${r.same.map(fmtUS).join(", ")}.${twin ? " To change it or add hours, open it and choose “Correct this timesheet”." : ""}`;
      const changes = (type, a, b) => {
        const out = [], nm = (D, i) => `${dayName(dateOf(type, D, i))} ${fmtUS(dateOf(type, D, i))}`, sid = (D, i) => D.days[i].cgSig ? D.days[i].cgSig.h : dateOf(type, D, i), times = (d) => d.shifts.map(shiftText).join(", "), names = (l) => l.map((t) => TASK_NAME[t]).join("; ");
        for (const [k, n] of [["caregiver", "Caregiver name"], ["client", "Client name"]]) if (a[k].trim() !== b[k].trim()) out.push(`${n}: ${a[k].trim()} changed to ${b[k].trim()}`);
        if (datesText(type, a) !== datesText(type, b)) out.push(`Dates: ${datesText(type, a)} changed to ${datesText(type, b)}`);
        if (said(a) !== said(b)) out.push("Additional comments changed");
        const pair = worked(b).map((j) => [worked(a).find((i) => sid(a, i) === sid(b, j)), j]);
        worked(a).filter((i) => !pair.some((p) => p[0] === i)).forEach((i) => out.push(`${nm(a, i)}: day removed (${times(a.days[i])})`));
        pair.forEach(([i, j]) => {
          const y = b.days[j], add = (m) => out.push(`${nm(b, j)}: ${m}`);
          if (i === void 0) return add(y.cgSig ? "day put back" : `day added (${times(y)})`);
          const x = a.days[i];
          if (i !== j) add(`moved from ${nm(a, i)}`);
          if (times(x) !== times(y)) add(`${times(x)} changed to ${times(y)}`);
          const plus = y.tasks.filter((t) => !x.tasks.includes(t)), minus = x.tasks.filter((t) => !y.tasks.includes(t));
          if (plus.length) add(`task added: ${names(plus)}`);
          if (minus.length) add(`task removed: ${names(minus)}`);
          if (x.other.trim() !== y.other.trim()) add("“Other” task description changed");
          if (x.notes.trim() !== y.notes.trim()) add("notes changed");
          if (JSON.stringify([x.concerns, x.concernText.trim()]) !== JSON.stringify([y.concerns, y.concernText.trim()])) add("concern changed");
        });
        return out;
      };
      const finalData = (type, data) => {
        const x = JSON.parse(JSON.stringify(data));
        x.days = x.days.map((d) => d.on ? d : emptyDay(false));
        return x;
      };
      const dayProblems = (type, data, i, nowMs) => {
        const d = data.days[i], date = dateOf(type, data, i), out = [], add = (field, msg) => out.push({ day: i, field, msg }), good = [];
        d.shifts.forEach((s, k) => {
          const n = d.shifts.length > 1 ? ` for shift ${k + 1}` : "";
          if (!s.in) add(`in${k}`, `Enter the Clock-In Time${n}`);
          if (!s.out) add(`out${k}`, `Enter the Clock-Out Time${n}`);
          if (!s.in || !s.out) return;
          if (!s.next && s.out <= s.in) return add(`out${k}`, `Clock-Out Time must be later than Clock-In Time${n}. If the shift ended the next day, check “Ended the next day”`);
          if (s.next && s.out > s.in) return add(`out${k}`, `This shift is longer than 24 hours${n}. Check the times`);
          const x = span(date, s);
          if (!x) return;
          if ((s.brk || 0) >= Math.round((x[1] - x[0]) / 6e4)) add(`brk${k}`, `Break Time must be shorter than the shift${n}`);
          if (x[1] > nowMs + 6e4) add(`out${k}`, `This shift has not ended yet${n}. Sign and submit after it ends, or untick this day`);
          if (overlap([x], good)) add(`in${k}`, `Shift ${k + 1} overlaps another shift`);
          good.push(x);
        });
        if (!d.tasks.length) add("tasks", "Select at least one task");
        if (d.tasks.includes("other") && !d.other.trim()) add("other", "Describe the “Other” task");
        if (d.concerns.length && !d.concernText.trim()) add("ctext", "Describe the concern you marked");
        if (data.cgSig && !d.cgSig) add("cgSig", "The HHA / Caregiver has not signed for this day");
        if (data.clSig && !d.clSig) add("clSig", "The client has not signed for this day");
        return out;
      };
      const headProblems = (type, data, nowMs) => {
        const out = [], add = (field, msg) => out.push({ day: null, field, msg });
        if (!data.caregiver.trim()) add("caregiver", "Enter the HHA / Caregiver name");
        if (!data.client.trim()) add("client", "Enter the client name");
        if (type === "daily") {
          if (!data.start) add("date", "Choose the service day worked");
        } else {
          if (!data.start) add("date", "Select the week start date");
          if (!data.end) add("end", "Select the week end date");
          else if (data.start && data.end < data.start) add("end", "The week end date must be after the start date");
          else if (data.start && data.end > addDays(data.start, 6)) add("end", "A weekly timesheet covers up to 7 days. Check the end date");
        }
        if (data.start && (data.start < "2000-01-01" || data.start > "2099-12-31")) add("date", "Check the year");
        if (type === "weekly" && !worked(data).length) add("days", "Add at least one service day");
        if (type === "weekly" && weekText(data) > MAX.week && !worked(data).some((i) => data.days[i].notes.length + data.days[i].concernText.length > said(data).length)) add("comments", `Shorten the additional comments. The week has ${weekText(data)} characters and one page holds ${MAX.week}`);
        else if (type === "weekly" && weekText(data) > MAX.week && worked(data).length) {
          const i = worked(data).sort((a, b) => data.days[b].notes.length + data.days[b].concernText.length - data.days[a].notes.length - data.days[a].concernText.length)[0];
          out.push({ day: i, field: data.days[i].notes.length >= data.days[i].concernText.length ? "notes" : "ctext", msg: `Shorten the notes. The week has ${weekText(data)} characters and one page holds ${MAX.week}. Call the office with anything longer` });
        }
        return out;
      };
      const problems = (type, data, nowMs) => headProblems(type, data, nowMs).concat(worked(data).flatMap((i) => dayProblems(type, data, i, nowMs)), data.cgSig ? [] : [{ day: null, field: "cgSig", msg: "HHA / Caregiver signature is missing" }], data.clSig ? [] : [{ day: null, field: "clSig", msg: "Client signature is missing" }]);
      const hasConcern = (data) => worked(data).some((i) => data.days[i].concerns.length > 0);
      const nameKey = (v) => String(v).normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
      const lev = (a, b) => {
        let r = [...Array(b.length + 1).keys()];
        for (let i = 1; i <= a.length; i++) {
          const n = [i];
          for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, r[j] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          r = n;
        }
        return r[b.length];
      };
      const similar = (a, b) => {
        const t = (v) => nameKey(v).normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" "), x = t(a), y = t(b), j = (v) => v.join(" ");
        if (nameKey(a) === nameKey(b)) return false;
        if (j([...x].sort()) === j([...y].sort()) || j(x).length > 5 && lev(j(x), j(y)) <= 2) return true;
        const f = x[0], g = y[0];
        return x[x.length - 1] === y[y.length - 1] && x.length > 1 && y.length > 1 && (f.startsWith(g) || g.startsWith(f) || f.length > 3 && lev(f, g) <= 2);
      };
      const fullName = (v) => {
        const t = nameKey(v).split(" ").filter((w) => new RegExp("\\p{L}", "u").test(w) && !/^(mr|mrs|ms|miss|dr|the|my)\.?$/.test(w));
        return t.length >= 2 && !t.every((w) => /^(unknown|client|clients|patient|name|na|n\/a|none|no|not|sure|same|self|full|first|last)$/.test(w));
      };
      const flagOverlaps = (list) => {
        const by = /* @__PURE__ */ new Map();
        list.filter((r) => r.status !== "replaced").forEach((r) => {
          const k = nameKey(r.caregiver);
          if (!by.has(k)) by.set(k, []);
          by.get(k).push(r);
        });
        by.forEach((l) => {
          l.sort((a, b) => a.start < b.start ? -1 : 1);
          l.forEach((a, i) => {
            for (let j = i + 1; j < l.length && l[j].start <= addDays(a.end, 1); j++) if (overlap(a.spans, l[j].spans)) a.overlap = l[j].overlap = true;
          });
        });
        return list;
      };
      const kind = (rec) => rec.type === "weekly" ? "Weekly" : "Daily";
      const summary = (rec) => ({
        type: rec.type,
        no: rec.no,
        version: rec.version,
        submittedAt: rec.submittedAt,
        caregiver: rec.data.caregiver.trim(),
        client: rec.data.client.trim(),
        start: rec.data.start,
        end: rec.data.end || rec.data.start,
        dates: datesText(rec.type, rec.data),
        days: worked(rec.data).map((i) => dateOf(rec.type, rec.data, i)),
        minutes: totalMin(rec.type, rec.data),
        concern: hasConcern(rec.data),
        corrected: !!rec.office,
        entered: !!rec.entered,
        overlap: false,
        spans: spans(rec.type, rec.data)
      });
      const listed = (r) => ({ ...r, in: r.type === "daily" && r.spans.length ? local(Math.min(...r.spans.map((x) => x[0]))).time : "", out: r.type === "daily" && r.spans.length ? local(Math.max(...r.spans.map((x) => x[1]))).time : "", shifts: r.spans.length, spans: void 0 });
      const idle = (x, last) => !!x.inactiveAt && local(Date.parse(x.inactiveAt)).date <= last;
      const tracker = (week, list, people, clients, nowMs) => {
        const end = addDays(week, 6), from = addDays(week, -28), due = moment(addDays(week, 8), "12:00"), rows = [];
        people.forEach((c) => {
          const mine = list.filter((r) => r.status !== "replaced" && nameKey(r.caregiver) === nameKey(c.name)), near = mine.filter((r) => r.days.some((d) => d >= from && d <= end));
          (/* @__PURE__ */ new Set([...c.clients || [], ...near.map((r) => r.clientId)])).forEach((id) => {
            const cl = clients.find((f) => f.id === id);
            if (!cl) return;
            const sheets = mine.filter((r) => r.clientId === id && r.days.some((d) => d >= week && d <= end));
            if (!sheets.length && (idle(c, end) || idle(cl, end))) return;
            rows.push({ caregiver: c.name, caregiverId: c.id, client: cl.name, clientId: id, sheets, state: sheets.length ? sheets.some((r) => r.status === "returned") ? "returned" : "in" : nowMs >= due ? "missing" : "waiting" });
          });
        });
        return rows;
      };
      const PAY0 = "2026-12-06", payStart = (d) => addDays(PAY0, Math.floor(Math.round((Date.parse(d) - Date.parse(PAY0)) / 864e5) / 14) * 14), isPay = (d) => isDate(d) && d >= "2000-01-15" && d < "2099-01-01" && payStart(d) === d;
      const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
      const typedHours = (v) => {
        v = String(v).trim();
        if (!v) return null;
        const a = /^(\d{1,3}):([0-5]\d)$/.exec(v), m = a ? +a[1] * 60 + +a[2] : /^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(v) ? Math.round(+v * 60) : NaN;
        return m <= 168 * 60 ? m : NaN;
      };
      const payOpen = (done, nowMs) => done.length ? addDays([...done].sort().pop(), 14) : addDays(payStart(local(nowMs).date), -14);
      const payroll = (start, list, people, draft, nowMs, gone = /* @__PURE__ */ new Set()) => {
        const by = /* @__PURE__ */ new Map(), wk = [start, addDays(start, 7)], end = addDays(start, 13), day = (x) => local(x[0]).date, rows0 = draft && draft.rows || {};
        list.filter((r) => r.status !== "replaced" && r.start <= end && r.end >= start).forEach((r) => {
          const k = nameKey(r.caregiver);
          by.set(k, [...by.get(k) || [], r]);
        });
        const all = people.map((c) => {
          const mine = by.get(nameKey(c.name)) || [], d = rows0[c.id] || {}, weeks = wk.map((w, n) => {
            const last = addDays(w, 6), inW = (r) => r.spans.filter((x) => day(x) >= w && day(x) <= last), sheets = mine.filter((r) => inW(r).length), ok = sheets.filter((r) => r.status === "approved"), wait2 = sheets.filter((r) => r.status !== "approved");
            const typed = d["w" + (n + 1)] || null;
            return { auto: 0, minutes: 0, typed, approved: ok.length, pending: wait2.length, waiting: wait2.reduce((m, r) => m + inW(r).reduce((q, x) => q + paid(x), 0), 0), missing: !sheets.length && !typed && !idle(c, last) && nowMs >= moment(addDays(w, 8), "12:00"), none: !sheets.length };
          });
          let till = 0, same = 0;
          mine.filter((r) => r.status === "approved").flatMap((r) => r.spans).sort((a, b) => a[0] - b[0]).forEach((x) => {
            const from = Math.max(till, x[0]), n = Math.floor(Math.round((Date.parse(day(x)) - Date.parse(start)) / 864e5) / 7), m = Math.max(0, Math.round((x[1] - from) / 6e4) - (x[2] || 0));
            if (from > x[0]) same += Math.round((Math.min(from, x[1]) - x[0]) / 6e4);
            till = Math.max(till, x[1]);
            if (n === 0 || n === 1) weeks[n].auto += m;
          });
          weeks.forEach((w) => {
            w.minutes = w.typed ? w.typed.minutes : w.auto;
          });
          const like = people.find((p) => p.id !== c.id && similar(p.name, c.name));
          return { id: c.id, name: c.name, inactive: !!c.inactiveAt, away: !!c.inactiveAt && d.off === void 0 && !d.notes && weeks.every((w, n) => w.none && !w.typed && idle(c, addDays(wk[n], 6))), weeks, total: weeks[0].minutes + weeks[1].minutes, notes: d.notes || "", same, like: like ? like.name : "", sheets: mine.filter((r) => r.status === "approved").map((r) => r.no) };
        }).filter((r) => !r.away);
        const off = (r) => {
          const d = rows0[r.id] || {};
          return d.off !== void 0 ? d.off : gone.has(r.id) && r.weeks.every((w) => w.none && !w.typed);
        }, rows = all.filter((r) => !off(r)), removed = all.filter(off).map((r) => ({ id: r.id, name: r.name, minutes: r.total })), names = new Set(rows.map((r) => nameKey(r.name)));
        const tot = (f) => rows.reduce((n, r) => n + f(r), 0), live2 = [...by.values()].flat().filter((r) => names.has(nameKey(r.caregiver)) && r.spans.some((x) => day(x) >= start && day(x) <= end));
        return { start, end, mid: wk[1], rows, removed, week1: tot((r) => r.weeks[0].minutes), week2: tot((r) => r.weeks[1].minutes), total: tot((r) => r.total), approved: live2.filter((r) => r.status === "approved").length, pending: live2.filter((r) => r.status !== "approved").map((r) => r.id), missing: tot((r) => r.weeks.filter((w) => w.missing).length), over: nowMs >= moment(addDays(end, 1), "00:00") };
      };
      const payLate = (done, list, people, seen, nowMs) => done.flatMap((h) => {
        const now2 = payroll(h.start, list, people, null, nowMs), was = new Map(h.rows.map((r) => [r.id, r]));
        return now2.rows.flatMap((r) => {
          const o = was.get(r.id), a = o ? o.weeks[0].auto + o.weeks[1].auto : 0, b = r.weeks[0].auto + r.weeks[1].auto, key = `${h.start}|${r.id}|${b}`;
          return a === b || seen.includes(key) ? [] : [{ key, start: h.start, end: h.end, name: r.name, was: a, now: b }];
        });
      });
      const payGone = (start, done, open) => {
        const out = /* @__PURE__ */ new Set(), l = [...done.map((h) => [h.start, h.rows.map((r) => r.id), (h.removed || []).map((r) => r.id)]), ...open.map(([s2, d]) => [s2, Object.keys(d.rows || {}).filter((k) => d.rows[k].off === false), Object.keys(d.rows || {}).filter((k) => d.rows[k].off)])].filter((x) => x[0] < start).sort((a, b) => a[0] < b[0] ? -1 : 1);
        l.forEach(([, on, off]) => {
          on.forEach((k) => out.delete(k));
          off.forEach((k) => out.add(k));
        });
        return out;
      };
      const payEdit = (draft, b, people, by, iso) => {
        const d = { rows: {}, seen: [], ...JSON.parse(JSON.stringify(draft || {})) };
        if (b.seen !== void 0) {
          if (!/^[\w|-]{1,80}$/.test(b.seen)) return "Not found";
          if (!d.seen.includes(b.seen)) d.seen.push(b.seen);
          return d;
        }
        if (!people.some((c) => c.id === b.id)) return "Caregiver not found";
        if (typeof b.off === "boolean") {
          d.rows[b.id] = { off: b.off };
          return d;
        }
        const r = d.rows[b.id] = d.rows[b.id] || {};
        for (const k of ["w1", "w2"]) if (b[k] !== void 0) {
          if (b[k] === null) delete r[k];
          else if (Number.isInteger(b[k]) && b[k] >= 0 && b[k] <= 168 * 60) r[k] = { minutes: b[k], by, at: iso };
          else return "Enter hours like 20:30 or 20.5";
        }
        if (b.notes !== void 0) r.notes = str(b.notes, 500);
        return d;
      };
      const payBrief = (h) => ({ start: h.start, end: h.end, total: h.total, people: h.rows.filter((r) => r.total).length, by: h.by, at: h.at });
      const unsigned = (data) => {
        const d = JSON.parse(JSON.stringify(data));
        for (const x of [d, ...d.days]) {
          delete x.cgSig;
          delete x.clSig;
        }
        return d;
      };
      const subject = (rec) => `Hayer Home Healthcare – ${kind(rec)} Timesheet – ${rec.data.client.trim()} – ${rec.data.caregiver.trim()} – ${datesText(rec.type, rec.data)}`;
      const fileName = (rec) => {
        const c = (v) => v.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
        const us = (d) => `${d.slice(5, 7)}-${d.slice(8)}-${d.slice(0, 4)}`;
        if (rec.type === "weekly") return `${c(rec.data.caregiver)} – Week ${us(rec.data.start)} to ${us(rec.data.end)}.pdf`;
        return `${c(rec.data.client)} – ${c(rec.data.caregiver)} – ${kind(rec)} – ${us(rec.data.start)}.pdf`;
      };
      const emailText = (rec) => {
        const { type, data } = rec, con = worked(data).filter((i) => data.days[i].concerns.length), nm = (i) => `${slotName(type, data, i)} ${fmtUS(dateOf(type, data, i))}`;
        return [
          ...rec.entered ? [`ENTERED BY THE OFFICE: ${rec.entered.by}, ${fmtStamp(rec.entered.at)}`, `Reason: ${rec.entered.reason}`, "Not signed electronically by the caregiver or the client.", ""] : [],
          ...con.length ? ["CONCERN REPORTED:", ...con.map((i) => `${nm(i)}: ${data.days[i].concerns.join(", ")}. ${data.days[i].concernText.trim()}`), ""] : [],
          `Client: ${data.client.trim()}`,
          `HHA / Caregiver: ${data.caregiver.trim()}`,
          `${type === "weekly" ? "Week" : "Service date"}: ${datesText(type, data)}`,
          "",
          ...rec.office && !rec.entered ? ["Hours for payroll:"] : [],
          ...worked(data).map((i) => `${nm(i)}: ${data.days[i].shifts.map(shiftText).join(", ")}, ${dur(dayMin(type, data, i))}`),
          `Total: ${totalText(totalMin(type, data))}`,
          "",
          `Submission ID: ${rec.no}`,
          `Submitted: ${fmtStamp(rec.submittedAt)}`,
          "",
          `${rec.office && !rec.entered ? "The original signed timesheet" : `The completed timesheet, with tasks${rec.entered ? "" : " and signatures"},`} is attached as a PDF. The same PDF is filed in the client’s folder in the Office Administrator Portal.`
        ].join("\n");
      };
      const csv = (rows) => {
        const c = (v) => {
          v = String(v ?? "");
          if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
          return `"${v.replace(/"/g, '""')}"`;
        };
        return "\uFEFF" + [["Submission ID", "Version", "Type", "Client", "HHA / Caregiver", "Start date", "End date", "Days worked", "Hours", "Minutes", "Submitted", "Status", "Email"], ...rows.map((r) => [r.no, r.version, r.type === "weekly" ? "Weekly" : "Daily", r.client, r.caregiver, fmtUS(r.start), fmtUS(r.end), r.days.length, dec(r.minutes), r.minutes, fmtStamp(r.submittedAt), r.status, r.mail && r.mail.status])].map((r) => r.map(c).join(",")).join("\r\n");
      };
      return {
        TZ,
        DAYS,
        GROUPS,
        TASK_IDS,
        TASK_NAME,
        CONCERNS,
        NOTICES,
        STATEMENT,
        MAX,
        addDays,
        weekday,
        weekOf,
        isDate,
        local,
        moment,
        fmtDate,
        fmtUS,
        fmtTime,
        fmtStamp,
        empty,
        emptyDay,
        dateOf,
        slots,
        slotName,
        dayName,
        shiftMin,
        dayMin,
        worked,
        totalMin,
        dur,
        dec,
        totalText,
        spans,
        overlap,
        ended,
        late,
        datesText,
        shiftText,
        dayKey,
        dropStale,
        inkBox,
        inkPath,
        clean,
        finalData,
        altered,
        unsigned,
        officeFix,
        officeEntry,
        officeProblems,
        payStart,
        isPay,
        hm,
        idle,
        typedHours,
        payOpen,
        payroll,
        payLate,
        payGone,
        payEdit,
        payBrief,
        clash,
        clashText,
        changes,
        dayProblems,
        headProblems,
        problems,
        hasConcern,
        weekText,
        nameKey,
        similar,
        fullName,
        flagOverlaps,
        tracker,
        said,
        oneDay,
        noteLines,
        signedAt,
        dayBreak,
        summary,
        listed,
        subject,
        fileName,
        emailText,
        csv
      };
    });
  }
});

// ../server/src/backup-status.js
var require_backup_status = __commonJS({
  "../server/src/backup-status.js"(exports2, module2) {
    "use strict";
    async function status(pool2, nowMs = Date.now()) {
      const { rows: runs } = await pool2.query('select id, kind, status, started_at "startedAt", finished_at "finishedAt", message, info from backup_runs order by id desc limit 60'), { rows: [state] } = await pool2.query('select seen_at "seenAt", next_at "nextAt", places from backup_state where id=1');
      const b = runs.filter((r) => r.kind !== "restore-test"), t = runs.filter((r) => r.kind === "restore-test"), good = async (sql) => (await pool2.query(`select finished_at "finishedAt", info from backup_runs where status='success' and ${sql} order by id desc limit 1`)).rows[0] || null, last = await good(`kind<>'restore-test'`), tested = await good(`kind='restore-test'`), warn = [], age = (d) => d ? (nowMs - +new Date(d)) / 36e5 : Infinity;
      if (!state || age(state.seenAt) > 0.25) warn.push("The backup service is not running.");
      if (state && !state.places.some((p) => p.id === "offsite")) warn.push(state.places.some((p) => p.id === "cloud") ? `Every copy is inside ${String(state.places[0].where || "one account").replace("Your", "your")}. There is no copy at a second company.` : "Offsite storage is not set up. There is no copy away from this server.");
      if (age(last && last.finishedAt) > 26) warn.push(last ? "There has been no fully checked backup in the last 26 hours." : "There is no fully checked backup yet.");
      if (age(tested && tested.finishedAt) > 8 * 24) warn.push(tested ? "The last passed recovery test is more than 8 days old." : "No recovery test has passed yet.");
      const bl = b.find((r) => !["requested", "running"].includes(r.status)), tl = t.find((r) => !["requested", "running"].includes(r.status));
      for (const [r, n] of [[bl, "The last backup"], [tl, "The last recovery test"]]) if (r && r.status !== "success") warn.push(`${n} ${r.status === "failed" ? "failed" : "needs attention"}: ${r.message}`);
      const busy = runs.some((r) => ["requested", "running"].includes(r.status));
      return { state: busy ? "running" : bl && bl.status === "failed" ? "failed" : warn.length ? "attention" : "success", warnings: [...new Set(warn)], last, tested, next: state && age(state.seenAt) <= 0.25 ? state.nextAt : null, places: state ? state.places : [], runs: runs.slice(0, 20) };
    }
    module2.exports = status;
  }
});

// ../server/public/pdf.js
var require_pdf = __commonJS({
  "../server/public/pdf.js"(exports2, module2) {
    (function(root, make) {
      if (typeof module2 === "object" && module2.exports) module2.exports = make(require_sheet());
      else root.TimesheetPdf = make(root.Sheet);
    })(typeof self !== "undefined" ? self : exports2, function(S) {
      "use strict";
      const NAVY = "#0b2a5b", INK = "#111418", LINE = "#3d4350", TINT = "#e6eef8";
      function draw(doc, rec, logo) {
        if (rec.office && !rec.entered) throw new Error("A corrected timesheet has no PDF of its own. Use the signed original.");
        const { type, data } = rec, L = 36, R = 576, W = R - L, weekly = type === "weekly", on = S.worked(data);
        const f = (b, size, color) => doc.font(b ? "bold" : "body").fontSize(size).fillColor(color || INK);
        const text = (s, x, y2, w, o2) => doc.text(s, x, y2, Object.assign({ width: w, lineBreak: false }, o2));
        const fit = (s, x, y2, w, b, size, o2, color) => {
          let z = size;
          f(b, z, color);
          while (z > 3.8 && doc.widthOfString(s) > w) f(b, z -= 0.25, color);
          text(s, x, y2 + (size - z) / 2, w + 2, o2);
        };
        const hl = (y2, x1, x2, lw) => doc.moveTo(x1, y2).lineTo(x2, y2).lineWidth(lw || 0.6).strokeColor(LINE).stroke();
        const vl = (x, y1, y2) => doc.moveTo(x, y1).lineTo(x, y2).lineWidth(0.6).strokeColor(LINE).stroke();
        const sig = (s, x, y2, w, h) => {
          if (!s) return;
          if (s.typed) {
            const fk = doc.font("script")._font.font, has = [...s.by].every((c) => fk.hasGlyphForCodePoint(c.codePointAt(0))), run = (has ? fk : doc.font("body")._font.font).layout(s.by), b = run.bbox, k2 = Math.min((w - 4) / (b.maxX - b.minX), (h - 2) / (b.maxY - b.minY), 44 / (has ? fk : doc._font.font).unitsPerEm);
            doc.save().translate(x + (w - (b.maxX - b.minX) * k2) / 2 - b.minX * k2, y2 + (h + (b.maxY - b.minY) * k2) / 2 + b.minY * k2).scale(k2, -k2);
            let at = 0;
            run.glyphs.forEach((gl, n) => {
              const q = run.positions[n], d = gl.path.toSVG();
              if (d) doc.save().translate(at + q.xOffset, q.yOffset).path(d).fill("#111").restore();
              at += q.xAdvance;
            });
            doc.restore();
            return;
          }
          const [bx, by, bw, bh] = S.inkBox(s.s), k = Math.min(w / bw, h / bh);
          doc.save().translate(x + (w - bw * k) / 2 - bx * k, y2 + (h - bh * k) / 2 - by * k).scale(k).lineWidth((h > 36 ? 1.6 : 1.1) / k).lineCap("round").lineJoin("round").path(S.inkPath(s.s)).stroke("#10296b").restore();
        };
        const tick = (x, y2, yes) => {
          doc.roundedRect(x, y2, 8, 8, 1.6).lineWidth(0.8);
          if (yes) {
            doc.fillAndStroke(NAVY, NAVY);
            doc.moveTo(x + 1.8, y2 + 4.2).lineTo(x + 3.4, y2 + 5.9).lineTo(x + 6.3, y2 + 2.3).lineWidth(1.2).strokeColor("#fff").stroke();
          } else doc.strokeColor("#6b7484").stroke();
        };
        const box = (y1, y2, x2) => doc.roundedRect(L, y1, (x2 || R) - L, y2 - y1, 5).lineWidth(1.3).strokeColor(INK).stroke();
        const signer = (s) => !s ? "Not signed" : `${s.by}${s.role === "representative" ? " (authorized representative)" : ""}`, RED = "#9a1c13";
        const typedIn = rec.entered, officeNote = (yy) => {
          const why = typedIn.reason || "", h = why ? 24 : 15;
          doc.roundedRect(L, yy, W, h, 4).lineWidth(1).strokeColor(RED).stroke();
          fit(`Entered by the office: ${typedIn.by}, ${S.fmtStamp(typedIn.at)}. Not signed electronically.`, L + 6, yy + (why ? 3 : 4), W - 14, true, 7.4, {}, RED);
          if (why) fit(`Reason: ${why.replace(/\s+/g, " ")}`, L + 6, yy + 13, W - 14, false, 7.4);
        };
        let y;
        if (rec.demo) fit("DEMO, sample data", L, 776, W, false, 6.8, { align: "center" }, "#4a5160");
        const items = S.noteLines(type, data), o = { width: W - 16, lineGap: 0 }, head = (v) => v.n ? v.n + ": " : "";
        const flow = (top, size, joined, go) => {
          let yy = top + 17;
          if (joined) {
            f(true, size);
            const h = doc.heightOfString(items.map((v) => head(v) + v.t).join("   "), o);
            if (go) items.forEach((v, i) => {
              const x = i ? [] : [L + 8, yy], last = i === items.length - 1;
              f(true, size, v.c ? RED : NAVY);
              if (v.n) doc.text(head(v), ...x, { ...o, continued: true });
              f(!!v.c, size, v.c ? RED : INK);
              doc.text(v.t + (last ? "" : "   "), ...v.n ? [] : x, { ...o, continued: !last });
            });
            return yy + h + 3 - top;
          }
          items.forEach((v) => {
            f(true, size, v.c ? RED : NAVY);
            const h = doc.heightOfString(head(v) + v.t, o);
            if (go) {
              if (v.n) {
                doc.text(head(v), L + 8, yy, { ...o, continued: true });
                f(!!v.c, size, v.c ? RED : INK);
                doc.text(v.t, o);
              } else doc.text(v.t, L + 8, yy, o);
            }
            yy += h + size * 0.3;
          });
          return yy + 3 - top;
        };
        const need = (size) => items.length ? flow(0, size, true) : 30;
        const notesBox = (top, least, most) => {
          let size = 8.6, joined = false, h = items.length ? flow(top, size, false) : 30;
          while (h > most && size > 7.4) h = flow(top, size -= 0.2, false);
          if (h > most) {
            joined = true;
            size = 8.6;
            do
              h = flow(top, size, true);
            while (h > most && (size -= 0.1) > 3.6);
          }
          h = Math.max(least, Math.min(most, h));
          doc.save().roundedRect(L, top, W, h, 5).clip().rect(L, top, W, 14).fill(TINT).restore();
          f(true, 8.6);
          text("Daily Notes and Concerns", L + 8, top + 2.5, W);
          if (items.length) flow(top, size, joined, true);
          else {
            f(false, 8, "#4a5160");
            text("No notes or concerns entered.", L + 8, top + 18, W);
          }
          rec.noteSize = size;
          doc.roundedRect(L, top, W, h, 5).lineWidth(1.3).strokeColor(INK).stroke();
          return top + h;
        };
        if (logo) doc.image(logo, L, 32, { width: 168 });
        f(true, 19);
        text(weekly ? "Weekly Timesheet" : "Daily Timesheet", 330, 26, R - 330, { align: "right" });
        f(true, 10.5, NAVY);
        text("Personal Care / Homemaker", 330, 49, R - 330, { align: "right" });
        f(false, 8.4);
        text("13426 Cedar Rd, Cleveland Heights, OH 44118", 330, 63, R - 330, { align: "right" });
        text("Phone: 216-290-6800  •  Fax: 216-290-6900", 330, 75, R - 330, { align: "right" });
        doc.moveTo(L, 93).lineTo(R, 93).lineWidth(1.4).strokeColor("#14304f").stroke();
        const line = (label, v, x, yy, x2) => {
          f(true, 9.6);
          text(label, x, yy, 150);
          const a = x + doc.widthOfString(label) + 6;
          hl(yy + 13, a, x2);
          fit(v, a + 3, yy, x2 - a - 4, false, 9.6);
        };
        line("HHA / Caregiver name", data.caregiver, L, 104, 312);
        line("Client name", data.client, 324, 104, R);
        fit(`${weekly ? "Week" : "Service date"}: ${S.datesText(type, data)}`, L, 123, W, false, 8.4);
        y = 138;
        if (weekly) {
          const X = [L, 98, 152, 250, 312, 444, R], hh = 17, lh = (i) => data.days[i].shifts.length > 2 ? 7.3 : 8.4, rh = (i) => Math.max(25, 4 + lh(i) * data.days[i].shifts.length), top = y - 4, stamp = (v) => {
            const t = S.local(Date.parse(v));
            return `${+t.date.slice(5, 7)}/${+t.date.slice(8)} ${S.fmtTime(t.time)}`;
          };
          const bot = top + hh + S.DAYS.reduce((n, _, i) => n + (data.days[i].on ? rh(i) : 12), 0);
          doc.save().roundedRect(L, top, W, bot - top, 5).clip().rect(L, top, W, hh).fill(TINT).restore();
          ["Day", "Date", "Clock in / Clock out", "Total hours", "HHA / Caregiver signature", "Client signature"].forEach((h, i) => {
            f(true, 8);
            text(h, X[i], top + 4, X[i + 1] - X[i], { align: "center" });
          });
          y = top + hh;
          S.DAYS.forEach((_, i) => {
            const name = S.slotName(type, data, i), d = data.days[i], h = d.on ? rh(i) : 12, m = S.dayMin(type, data, i);
            hl(y, L, R);
            f(true, d.on ? 8.4 : 7.6, d.on ? INK : "#7b8494");
            text(name, L + 5, y + h / 2 - 5, 60);
            if (d.on) {
              f(false, 8.2);
              text(S.fmtUS(S.dateOf(type, data, i)), X[1], y + h / 2 - 5, X[2] - X[1], { align: "center" });
              d.shifts.forEach((s, k) => fit(`${S.fmtTime(s.in)} to ${S.fmtTime(s.out)}${s.next ? " +1" : ""}`, X[2] + 2, y + h / 2 - lh(i) / 2 * d.shifts.length + lh(i) * k - 0.5, X[3] - X[2] - 4, false, d.shifts.length > 2 ? 7 : 8, { align: "center" }));
              f(true, 8.2);
              text(S.dur(m), X[3], y + h / 2 - 9, X[4] - X[3], { align: "center" });
              fit(S.dec(m) + (S.dayBreak(d) ? `, ${S.dayBreak(d)} min break` : ""), X[3] + 1, y + h / 2 + 1, X[4] - X[3] - 4, false, 7, { align: "center" });
              [[d.cgSig, data.cgSig, 4], [d.clSig, data.clSig, 5]].forEach(([signed, s, c]) => {
                if (signed && s) sig(s, X[c] + 6, y + 2, X[c + 1] - X[c] - 12, h - 4);
                else if (typedIn) {
                  f(false, 7.4, "#4a5160");
                  text("Not signed", X[c], y + h / 2 - 4, X[c + 1] - X[c], { align: "center" });
                }
              });
            }
            y += h;
          });
          X.slice(1, -1).forEach((x) => vl(x, top, bot));
          box(top, bot);
          y = bot + 4;
          box(y, y + 17);
          vl(X[3], y, y + 17);
          f(true, 9);
          text("Weekly total", L, y + 3.5, X[3] - L - 8, { align: "right" });
          fit(S.totalText(S.totalMin(type, data)), X[3] + 6, y + 3.5, R - X[3] - 12, true, 9.4);
          y += 22;
          const ty = y, H2 = W / 2, halves = [[0, 1, 4], [2, 3, 5]], base = typedIn ? 703 : 731, room = base - ty, long = need(6.6), kh = Math.min(12.4, Math.max(8.4, (room - 16 - 9 - Math.max(58, 46 + long)) / 14)), tb = ty + 16 + 14 * kh, cw = 14.5, z = Math.min(7.8, kh * 0.66), k8 = Math.min(1, (kh - 1.6) / 8);
          doc.save().roundedRect(L, ty, W, tb - ty, 5).clip().rect(L, ty, W, 16).fill(TINT).restore();
          halves.forEach((gs, side) => {
            const x0 = L + side * H2, x1 = x0 + H2, tx = (i) => x1 - 7 * cw + i * cw;
            let yy = ty + 16;
            if (!side) {
              f(true, 9);
              text("Tasks Performed", L + 7, ty + 3, 150);
            }
            S.DAYS.forEach((_, i) => {
              f(true, 6.4, data.days[i].on ? INK : "#7b8494");
              text(S.slotName(type, data, i).slice(0, 3), tx(i), ty + 5, cw, { align: "center" });
            });
            gs.map((k) => S.GROUPS[k]).forEach((g) => {
              doc.rect(x0 + 0.7, yy, H2 - 1.4, kh).fill(TINT);
              hl(yy, x0, x1);
              f(true, z - 0.4, NAVY);
              text(g[0].toUpperCase(), x0 + 7, yy + kh / 2 - z * 0.6, 200);
              yy += kh;
              g[1].forEach((t) => {
                hl(yy, x0, x1, 0.4);
                fit(t[0] === "other" ? "Other (described in the notes)" : t[1], x0 + 7, yy + kh / 2 - z * 0.62, tx(0) - x0 - 11, false, z);
                S.DAYS.forEach((_, i) => {
                  vl(tx(i), yy, yy + kh);
                  if (data.days[i].on) {
                    doc.save().translate(tx(i) + cw / 2 - 4 * k8, yy + kh / 2 - 4 * k8).scale(k8);
                    tick(0, 0, data.days[i].tasks.includes(t[0]));
                    doc.restore();
                  }
                });
                yy += kh;
              });
            });
          });
          vl(L + H2, ty, tb);
          box(ty, tb);
          const left = base - tb - 9, nb = notesBox(tb + 4, 34, Math.max(40, left - (long > left - 58 ? 46 : 58))), sh = Math.min(92, base - nb - 5);
          y = nb + 5;
          const sw = (W - 8) / 2;
          [["HHA / Caregiver signature", data.cgSig, "cgSig"], ["Client signature", data.clSig, "clSig"]].forEach(([n, s, k2], k) => {
            const x = L + k * (sw + 8);
            doc.roundedRect(x, y, sw, sh, 5).lineWidth(1.3).strokeColor(INK).stroke();
            f(true, 7.8);
            text(n, x + 7, y + 5, 120);
            if (!s) {
              if (typedIn) {
                f(false, 8.4, "#4a5160");
                text("Not signed", x, y + sh / 2 - 2, sw, { align: "center" });
              }
              return;
            }
            sig(s, x + 8, y + 15, sw - 16, sh - 31);
            doc.moveTo(x + 8, y + sh - 14).lineTo(x + sw - 8, y + sh - 14).lineWidth(0.6).strokeColor("#8b94a3").stroke();
            fit(signer(s), x + 8, y + sh - 11.5, sw * 0.42, true, 7.4);
            fit("Signed electronically", x + sw * 0.45, y + sh - 11, sw * 0.55 - 8, false, 6.8, { align: "right" }, "#4a5160");
          });
          y += sh + 4;
          if (typedIn) {
            officeNote(y - 1);
            y += 27;
          }
        } else {
          const d = data.days[0], m = S.dayMin(type, data, 0), rest = d.shifts.some((s) => s.brk), X = rest ? [L, 116, 196, 276, 376, 446, R] : [L, 126, 216, 306, 406, R], hh = 20, rh = 21, top = y, bot = top + hh + rh * d.shifts.length;
          doc.save().roundedRect(L, top, W, bot - top, 5).clip().rect(L, top, W, hh).fill(TINT).restore();
          ["Day", "Date", "Clock in", "Clock out", ...rest ? ["Break"] : [], "Total hours"].forEach((h, i) => {
            f(true, 9);
            text(h, X[i], top + 5, X[i + 1] - X[i], { align: "center" });
          });
          d.shifts.forEach((s, k) => {
            const yy = top + hh + k * rh, sm = S.shiftMin(data.start, s);
            hl(yy, L, R);
            [S.dayName(data.start), data.start ? S.fmtUS(data.start) : "", S.fmtTime(s.in), S.fmtTime(s.out) + (s.next ? " (next day)" : ""), ...rest ? [s.brk ? `${s.brk} min` : "None"] : [], sm ? `${S.dur(sm)}  (${S.dec(sm)})` : ""].forEach((v, i) => fit(v, X[i] + 2, yy + 5, X[i + 1] - X[i] - 4, i === 0 || i === X.length - 2, 9.4, { align: "center" }));
          });
          X.slice(1, -1).forEach((x) => vl(x, top, bot));
          box(top, bot);
          y = bot + 6;
          box(y, y + 21, R);
          f(true, 10);
          text("Total hours worked", L, y + 5, 216, { align: "right" });
          vl(260, y, y + 21);
          fit(S.totalText(m), 268, y + 5, 300, true, 10.5);
          y += 30;
          const ty = y, cols = [[0, 1], [2, 4], [3, 5]], cx = [0, 236, 400, W];
          let ym = 0;
          f(true, 11);
          text("Tasks Performed", L + 8, y + 7, 200);
          y += 27;
          cols.forEach((c, k) => {
            let yy = y;
            c.forEach((gi) => {
              const g = S.GROUPS[gi];
              f(true, 7.8, NAVY);
              text(g[0].toUpperCase(), L + 8 + cx[k], yy, cx[k + 1] - cx[k] - 12);
              yy += 13;
              g[1].forEach((t2) => {
                const x = L + 8 + cx[k], yes = d.tasks.includes(t2[0]);
                tick(x, yy + 1.5, yes);
                fit(t2[1], x + 13, yy, cx[k + 1] - cx[k] - 24, yes, 8.8);
                yy += 15;
              });
              yy += 5;
            });
            ym = Math.max(ym, yy);
          });
          if (d.tasks.includes("other")) {
            f(false, 9);
            const o2 = "Other: " + d.other.trim();
            doc.text(o2, L + 8, ym, { width: W - 16 });
            ym = doc.y + 4;
          }
          box(ty, ym + 2);
          y = ym + 6;
          const room = 776 - y - (typedIn ? 93 : 67), sg = need(7) > room - 128 ? 84 : 128;
          y = notesBox(y, 36, room - sg) + 6;
          const half = (W - 14) / 2;
          [["HHA / Caregiver signature", data.cgSig, d.cgSig], ["Client signature", data.clSig, d.clSig]].forEach(([n, s, on1], k) => {
            const x = L + k * (half + 14);
            doc.roundedRect(x, y, half, sg, 5).lineWidth(1.2).strokeColor(INK).stroke();
            f(true, 9);
            text(n, x + 8, y + 6, half);
            sig(s, x + 10, y + 18, half - 20, sg - 50);
            hl(y + sg - 30, x + 8, x + half - 8);
            fit(signer(s), x + 8, y + sg - 26, half - 16, true, 9.2);
            if (s) {
              f(false, 7.6, "#4a5160");
              text("Signed electronically", x + 8, y + sg - 13, half);
            }
          });
          y += sg + 10;
          if (typedIn) {
            officeNote(y - 4);
            y += 26;
          }
        }
        fit(S.STATEMENT, L, y, W, true, 7.8, { align: "center" });
        y += weekly ? 10 : 14;
        S.NOTICES.forEach((n, i) => {
          fit("•  " + n, L + 4, y, W - 8, i === 1 || i === 2, 6.9);
          y += 8.6;
        });
      }
      function render(PDFDocument, rec, assets) {
        return new Promise((ok, no) => {
          const doc = new PDFDocument({ size: "LETTER", margin: 0, info: { Title: rec.type === "weekly" ? "Weekly Timesheet" : "Daily Timesheet", Author: "Hayer Home Healthcare" } });
          const chunks = [];
          doc.on("data", (c) => chunks.push(c));
          doc.on("end", () => ok(chunks));
          doc.on("error", no);
          try {
            doc.registerFont("body", assets.body);
            doc.registerFont("bold", assets.bold);
            doc.registerFont("script", assets.script);
            draw(doc, rec, assets.logo);
            doc.end();
          } catch (e) {
            no(e);
          }
        });
      }
      return { render };
    });
  }
});

// ../server/src/secure.js
var require_secure = __commonJS({
  "../server/src/secure.js"(exports2) {
    "use strict";
    var c = require("crypto");
    var scrypt = (pw, salt) => new Promise((ok, no) => c.scrypt(pw.normalize("NFKC"), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 << 20 }, (e, k) => e ? no(e) : ok(k)));
    exports2.hashPassword = async (pw) => {
      const s = c.randomBytes(16);
      return `${s.toString("hex")}:${(await scrypt(pw, s)).toString("hex")}`;
    };
    exports2.checkPassword = async (pw, stored) => {
      const [s, h] = stored.split(":");
      const want = Buffer.from(h || "", "hex"), got = await scrypt(pw, Buffer.from(s, "hex"));
      return want.length === got.length && c.timingSafeEqual(got, want);
    };
    exports2.token = () => c.randomBytes(32).toString("base64url");
    exports2.sha = (s) => c.createHash("sha256").update(s).digest("hex");
    exports2.vault = (hex) => {
      if (!/^[0-9a-f]{64}$/i.test(hex || "")) throw new Error("DATA_KEY must be 64 hex characters (openssl rand -hex 32)");
      const key = Buffer.from(hex, "hex");
      const sealBytes = (v, where) => {
        const iv = c.randomBytes(12), e = c.createCipheriv("aes-256-gcm", key, iv);
        e.setAAD(Buffer.from(where));
        const b = Buffer.concat([e.update(v), e.final()]);
        return Buffer.concat([iv, e.getAuthTag(), b]);
      };
      const openBytes = (b, where) => {
        const d = c.createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
        d.setAAD(Buffer.from(where));
        d.setAuthTag(b.subarray(12, 28));
        return Buffer.concat([d.update(b.subarray(28)), d.final()]);
      };
      const lookup = c.createHmac("sha256", key).update("lookup").digest();
      return {
        sealBytes,
        openBytes,
        seal: (v, where) => sealBytes(Buffer.from(JSON.stringify(v)), where),
        open: (b, where) => JSON.parse(openBytes(b, where).toString("utf8")),
        // Lets the database match a name without being able to read it.
        index: (v) => c.createHmac("sha256", lookup).update(v).digest("hex")
      };
    };
    var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    exports2.newTotp = () => [...c.randomBytes(32)].map((b) => A[b & 31]).join("");
    var b32 = (s) => {
      let bits = "";
      for (const ch of s) bits += A.indexOf(ch).toString(2).padStart(5, "0");
      return Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
    };
    var code = exports2.totpAt = (secret, step) => {
      const m = Buffer.alloc(8);
      m.writeBigUInt64BE(BigInt(step));
      const h = c.createHmac("sha1", b32(secret)).update(m).digest(), o = h[19] & 15;
      return String((h.readUInt32BE(o) & 2147483647) % 1e6).padStart(6, "0");
    };
    exports2.checkTotp = (secret, given, lastStep, nowMs) => {
      const t = Math.floor(nowMs / 3e4);
      for (const s of [t - 1, t, t + 1]) if (s > lastStep && code(secret, s) === String(given)) return s;
      return 0;
    };
    exports2.subNo = (date) => `HHC-${date.slice(2).replace(/-/g, "")}-${[...c.randomBytes(6)].map((b) => A[b & 31]).join("")}`;
  }
});

// ../server/src/mail.js
var require_mail = __commonJS({
  "../server/src/mail.js"(exports2, module2) {
    "use strict";
    var S = require_sheet();
    module2.exports = ({ pool: pool2, vault, transport, cfg, log = console }) => {
      const prefs = async () => {
        const { rows: [r] } = await pool2.query("select value from office_prefs where id=1"), v = { copyTo: "", urgent: false, alerts: true, ...r && r.value };
        if (cfg.noCopy || !cfg.recoveryEmails.includes(v.copyTo) || v.copyTo === cfg.officeEmail) v.copyTo = "";
        return v;
      };
      const original = async (id) => {
        for (const x of (await pool2.query("select b.id, b.record, d.pdf from submissions a join submissions b on b.sheet_id=a.sheet_id join documents d on d.submission_id=b.id where a.id=$1 order by b.version desc", [id])).rows) {
          const r = vault.open(x.record, x.id);
          if (!r.office && !r.entered) return vault.openBytes(x.pdf, "pdf:" + x.id);
        }
      };
      async function build(row, pref) {
        const rec = vault.open(row.record, row.submission_id);
        const base = { from: cfg.mailFrom, to: cfg.officeEmail, ...pref.copyTo ? { cc: pref.copyTo } : {}, messageId: `<${row.submission_id}.${row.id}@timesheets.hayerhhc.com>` };
        if (cfg.emailMode !== "full") return { ...base, subject: "Hayer Home Healthcare – a timesheet was submitted", text: `Submission ID: ${rec.no}
Sign in to review it: ${cfg.publicUrl}/#office
` };
        const hot = pref.urgent && S.hasConcern(rec.data);
        return { ...base, ...hot ? { priority: "high" } : {}, subject: (hot ? "CONCERN REPORTED – " : "") + S.subject(rec), text: S.emailText(rec) + `

Office portal: ${cfg.publicUrl}/#office`, attachments: [{ filename: S.fileName(rec), content: rec.office && !rec.entered ? await original(row.submission_id) : vault.openBytes(row.pdf, "pdf:" + row.submission_id), contentType: "application/pdf" }] };
      }
      let running = null;
      async function work() {
        if (cfg.noMail) return;
        for (; ; ) {
          const { rows: [row] } = await pool2.query(`update outbox o set attempts=attempts+1, next_at=now()+interval '5 minutes' from submissions s join documents d on d.submission_id=s.id
        where s.id=o.submission_id and o.id=(select id from outbox where status='pending' and next_at<=now() order by id limit 1 for update skip locked)
        returning o.id, o.attempts, o.submission_id, s.record, d.pdf`);
          if (!row) return;
          try {
            await transport.sendMail(await build(row, await prefs()));
            await pool2.query(`update outbox set status='sent', sent_at=now(), last_error=null where id=$1`, [row.id]);
          } catch (e) {
            await pool2.query(`update outbox set status=$2, last_error=$3, next_at=now()+$4*interval '1 minute' where id=$1`, [row.id, row.attempts >= 12 ? "failed" : "pending", String(e.code || "send error").slice(0, 80), Math.min(360, 2 ** row.attempts)]);
            log.error("email not sent:", e.code || "send error");
          }
        }
      }
      const report = async (messageId, event) => {
        const m = /^<?[0-9a-f-]{36}\.(\d{1,15})@timesheets\.hayerhhc\.com>?$/.exec(String(messageId || ""));
        if (!m) return false;
        const { rowCount } = event === "delivered" ? await pool2.query(`update outbox set delivered_at=coalesce(delivered_at,now()) where id=$1 and status='sent'`, [m[1]]) : event === "failed" ? await pool2.query(`update outbox set status='failed', delivered_at=null, last_error='Returned by the receiving mailbox' where id=$1 and status='sent'`, [m[1]]) : { rowCount: 0 };
        return rowCount > 0;
      };
      return { prefs, report, run: () => running = running || work().finally(() => {
        running = null;
      }) };
    };
  }
});

// ../server/src/bin.js
var require_bin = __commonJS({
  "../server/src/bin.js"(exports2, module2) {
    "use strict";
    var { randomUUID } = require("crypto");
    var S = require_sheet();
    module2.exports = ({ q, vault, audit, folders, spell, claim, Stop, pay, now }) => {
      const grab = async (sql, args, db) => (await q(`select to_jsonb(x) j from (${sql}) x`, args, db)).map((r) => r.j);
      const put = async (t, rows, db) => {
        if (rows.length) await q(`insert into ${t} select * from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(rows)], db);
      };
      const may = (on, db) => q(`select set_config('hts.delete',$1,true)`, [on ? "on" : ""], db), info = (r) => vault.open(r.info, "bin:" + r.id), cgInfo = (r) => vault.open(r.info, "cg:" + r.id);
      const trail = (l, id) => {
        const f = l.find((x) => x.id === id);
        return f ? (f.parent ? trail(l, f.parent) + " / " : "") + f.name : "";
      };
      const list = async (db) => (await q("select id, kind, at, by_name, info from bin order by at desc, id", [], db)).map((r) => ({ id: r.id, kind: r.kind, at: r.at, by: r.by_name, ...info(r) }));
      const tidy = async (db) => {
        for (const c of await q(`select id, info from caregivers c where not exists(select 1 from sheets s where s.caregiver_key=c.name_key) and not exists(select 1 from bin b where b.kind='caregiver' and b.ref=c.id)`, [], db)) if (cgInfo(c).gone) await q("delete from caregivers where id=$1", [c.id], db);
      };
      async function keep(req, db, { kind, ref, show, ids = [], tree = [], extra = {} }) {
        const id = randomUUID(), l = await folders(db), data = { sheets: await grab("select * from sheets where id=any($1)", [ids], db), submissions: await grab("select * from submissions where sheet_id=any($1) order by version", [ids], db), ...extra };
        for (const t of ["decisions", "outbox"]) data[t] = await grab(`select * from ${t} where submission_id in(select id from submissions where sheet_id=any($1))`, [ids], db);
        const home = /* @__PURE__ */ new Set();
        for (let f of [...tree, ...data.sheets.map((s) => s.folder_id)]) for (; f && !home.has(f); f = (l.find((x) => x.id === f) || {}).parent) home.add(f);
        data.folders = await grab(`select * from folders where id=any($1) and kind<>'unknown'`, [[...home]], db);
        data.spellings = await grab("select * from spellings where folder_id=any($1)", [data.folders.map((f) => f.id)], db);
        if (tree.length) {
          data.hints = await grab("select id sheet, suggest folder from sheets where suggest=any($1) and id<>all($2)", [tree, ids], db);
          data.links = (await q("select id, info from caregivers", [], db)).flatMap((c) => (cgInfo(c).clients || []).filter((f) => tree.includes(f)).map((folder) => ({ cg: c.id, folder })));
        }
        const at = new Map(data.sheets.map((s) => [s.id, s])), items = data.submissions.filter((b) => at.get(b.sheet_id).version === b.version).map((b) => {
          const s = vault.open(Buffer.from(b.summary.slice(2), "hex"), "sum:" + b.id), x = at.get(b.sheet_id);
          return { client: s.client, caregiver: s.caregiver, type: s.type, dates: s.dates, minutes: s.minutes, no: s.no, status: x.status, versions: x.version, folder: trail(l, x.folder_id) };
        });
        await q("insert into bin(id,kind,ref,by_id,by_name,at,info,data) values($1,$2,$3,$4,$5,$6,$7,$8)", [id, kind, ref, req.user.id, req.user.name, new Date(now()), vault.seal({ ...show, items }, "bin:" + id), vault.seal(data, "bindata:" + id)], db);
        await q("insert into bin_docs(submission_id,bin_id,pdf,sha256) select submission_id,$2,pdf,sha256 from documents where submission_id in(select id from submissions where sheet_id=any($1))", [ids, id], db);
        if (ids.length) {
          await may(true, db);
          for (const t of ["outbox", "decisions", "documents"]) await q(`delete from ${t} where submission_id in(select id from submissions where sheet_id=any($1))`, [ids], db);
          await q("delete from submissions where sheet_id=any($1)", [ids], db);
          await q("delete from sheets where id=any($1)", [ids], db);
          await may(false, db);
          for (const x of items) await audit(req, "moved timesheet to Recycle Bin", x.no, db);
        }
        if (tree.length) await q("delete from folders where id=any($1)", [tree], db);
        return id;
      }
      const take = async (id, db) => {
        const [r] = /^[0-9a-f-]{36}$/i.test(id || "") ? await q("select * from bin where id=$1 for update", [id], db) : [];
        if (!r) throw new Stop(404, "That is no longer in the Recycle Bin");
        return r;
      };
      const drop = async (ids, db) => {
        await may(true, db);
        await q("delete from bin where id=any($1)", [ids], db);
        await may(false, db);
        await tidy(db);
      };
      async function restore(req, db, id) {
        const r = await take(id, db), show = info(r), data = vault.open(r.data, "bindata:" + r.id), notes = [], l = await folders(db), map = new Map(l.map((f) => [f.id, f.id])), made = /* @__PURE__ */ new Set();
        const todo = [...data.folders];
        while (todo.length) {
          const i = todo.findIndex((f2) => !f2.parent || map.has(f2.parent) || !todo.some((x) => x.id === f2.parent)), f = todo.splice(Math.max(i, 0), 1)[0];
          if (l.some((x) => x.id === f.id)) continue;
          const name = vault.open(Buffer.from(f.name.slice(2), "hex"), "folder:" + f.id), parent = map.get(f.parent) || null, [own] = f.kind === "client" ? await q("select folder_id from spellings where name_key=$1", [spell(name)], db) : [];
          const twin = own ? own.folder_id : f.kind === "custom" ? (l.find((x) => x.kind === "custom" && (x.parent || null) === parent && S.nameKey(x.name) === S.nameKey(name)) || {}).id : null;
          if (twin) {
            map.set(f.id, twin);
            notes.push(`A folder named ${name} was already there, so everything went into it.`);
          } else {
            await put("folders", [{ ...f, parent }], db);
            l.push({ id: f.id, kind: f.kind, name, parent });
            map.set(f.id, f.id);
          }
          made.add(f.id);
        }
        for (const s of data.spellings) if (made.has(s.folder_id)) await q("insert into spellings values($1,$2) on conflict do nothing", [s.name_key, map.get(s.folder_id)], db);
        await put("sheets", data.sheets.map((s) => ({ ...s, folder_id: map.get(s.folder_id) || s.folder_id, suggest: map.get(s.suggest) || null })), db);
        await put("submissions", data.submissions, db);
        await q("insert into documents(submission_id,pdf,sha256) select submission_id,pdf,sha256 from bin_docs where bin_id=$1", [r.id], db);
        await put("decisions", data.decisions, db);
        await put("outbox", data.outbox, db);
        for (const h of data.hints || []) await q(`update sheets set suggest=$2 where id=$1 and suggest is null and why='similar'`, [h.sheet, map.get(h.folder)], db);
        for (const f of data.folders) if (f.kind === "client" && made.has(f.id) && await claim(map.get(f.id), db)) notes.push("Timesheets that were waiting under this name went into the folder too.");
        for (const k of data.links || []) {
          const [c] = await q("select * from caregivers where id=$1", [k.cg], db), x = c && cgInfo(c), to = map.get(k.folder);
          if (x && !x.gone && !x.clients.includes(to)) await q("update caregivers set info=$2, updated_at=now() where id=$1", [c.id, vault.seal({ ...x, clients: [...x.clients, to] }, "cg:" + c.id)], db);
        }
        if (data.caregiver) await person(data, notes, db);
        if (r.kind === "payroll") await payName(r, show, data, notes, db);
        await drop([r.id], db);
        await audit(req, `restored ${r.kind} from Recycle Bin`, r.kind === "timesheet" && show.items[0] ? show.items[0].no : r.ref, db);
        return { note: [...new Set(notes)].join(" ") };
      }
      async function person({ caregiver: c, pay: saved = {} }, notes, db) {
        const old = vault.open(Buffer.from(c.info.slice(2), "hex"), "cg:" + c.id), [live] = await q("select * from caregivers where name_key=$1 for update", [c.name_key], db), n = live && cgInfo(live), done = await pay.done(db);
        let id = c.id, x = old;
        if (live && !n.gone) {
          const text = [...new Set([n.notes, old.notes].filter(Boolean))].join("\n");
          x = { ...old, phone: n.phone || old.phone, email: n.email || old.email, notes: text.slice(0, 500), clients: [.../* @__PURE__ */ new Set([...n.clients, ...old.clients])] };
          notes.push(`${old.name} had been added again, so the two records are now one.`);
          if (done.some((h) => h.rows.some((p) => p.id === live.id))) id = live.id;
        }
        if (live) await q("delete from caregivers where id=$1", [live.id], db);
        await q("insert into caregivers(id,name_key,info,inactive_at) values($1,$2,$3,$4)", [id, c.name_key, vault.seal(x, "cg:" + id), live && !n.gone ? live.inactive_at : c.inactive_at || null], db);
        const starts = /* @__PURE__ */ new Set([...Object.keys(saved), ...await pay.starts(db)]);
        for (const s of starts) {
          if (done.some((h) => h.start === s)) {
            notes.push("Payroll hours typed for a finished pay period were not changed.");
            continue;
          }
          const d = { rows: {}, ...await pay.draft(s, db) }, was = d.rows[id], newer = live && live.id !== id ? d.rows[live.id] : void 0;
          if (!saved[s] && !newer) continue;
          if (newer) delete d.rows[live.id];
          d.rows[id] = { ...saved[s], ...was, ...newer };
          await pay.save(s, d, db);
        }
      }
      async function payName(r, show, data, notes, db) {
        let [c] = await q("select * from caregivers where id=$1", [r.ref], db);
        if (!c) [c] = await q("select * from caregivers where name_key=$1", [vault.index(S.nameKey(show.name))], db);
        if (!c || cgInfo(c).gone) throw new Stop(409, `Restore the caregiver ${show.name} first. Then restore this payroll entry.`);
        const done = await pay.done(db), late = done.some((h) => h.start === data.start), start = late ? S.payOpen(done.map((h) => h.start), now()) : data.start, d = { rows: {}, ...await pay.draft(start, db) };
        if (late) notes.push("That pay period is finished and cannot change, so the name is back on the payroll that is open now.");
        d.rows[c.id] = { ...late ? {} : data.row, ...late ? d.rows[c.id] : {}, off: false };
        await pay.save(start, d, db);
      }
      const erase = async (req, db, id) => {
        const r = await take(id, db), show = info(r);
        await drop([r.id], db);
        await audit(req, `permanently deleted ${r.kind}`, r.kind === "timesheet" && show.items[0] ? show.items[0].no : r.ref, db);
      };
      const empty = async (req, db, ids) => {
        const have = (await q("select id from bin for update", [], db)).map((r) => r.id), want = new Set(Array.isArray(ids) ? ids : []);
        if (have.length !== want.size || have.some((x) => !want.has(x))) throw new Stop(409, "The Recycle Bin changed while you were looking. Check it again, then empty it.");
        for (const x of have) await erase(req, db, x);
      };
      const payEntry = async (ref, start, db) => {
        for (const r of await q(`select id, info from bin where kind='payroll' and ref=$1 order by at desc`, [ref], db)) if (info(r).start === start) return r.id;
      };
      return { list, keep, restore, erase, empty, payEntry, tidy };
    };
  }
});

// ../server/src/messages.js
var require_messages = __commonJS({
  "../server/src/messages.js"(exports2, module2) {
    "use strict";
    var { randomUUID } = require("crypto");
    var KINDS = { care: "Care Request", job: "Job Application" };
    module2.exports = ({ q, vault, transport, cfg, now, log, Stop }) => {
      const line = (v, max, label, need = true) => {
        v = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim() : "";
        if (need && !v || v.length > max) throw new Stop(400, need && !v ? `${label} is required` : `${label} is too long`);
        return v;
      };
      const read = (b) => {
        b = b && typeof b === "object" ? b : {};
        if (!Object.hasOwn(KINDS, b.kind)) throw new Stop(400, "Choose care or a job");
        const m = {
          kind: b.kind,
          first: line(b.first, 80, "First name"),
          last: line(b.last, 80, "Last name"),
          phone: line(b.phone, 40, "Phone number"),
          email: line(b.email, 160, "Email"),
          zip: line(b.zip, 12, "ZIP code"),
          who: line(b.who, 80, "Who needs care", false),
          choice: line(b.choice, 80, b.kind === "care" ? "Service needed" : "Position", b.kind === "job" || !b.who),
          message: typeof b.message === "string" ? b.message.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim() : ""
        };
        if (m.message.length > 3e3) throw new Stop(400, "The message is too long");
        if (m.phone.replace(/\D/g, "").length < 10) throw new Stop(400, "Enter a 10-digit phone number");
        if (!/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]{2,}$/.test(m.email)) throw new Stop(400, "Enter a valid email address");
        return m;
      };
      const build = (id, m) => ({
        from: cfg.mailFrom.replace(" Timesheets", " Website"),
        to: cfg.officeEmail,
        replyTo: m.email,
        messageId: `<${id}@website.hayerhhc.com>`,
        subject: `${KINDS[m.kind]} – Hayer Home Healthcare website`,
        text: [`${KINDS[m.kind].toUpperCase()} FROM HAYERHHC.COM`, `Received: ${new Date(m.at).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "full", timeStyle: "short" })}`, "", `Name: ${m.first} ${m.last}`, `Phone: ${m.phone}`, `Email: ${m.email}`, `ZIP code: ${m.zip}`, ...m.who ? [`Care is for: ${m.who}`] : [], ...m.choice ? [`${m.kind === "care" ? "Service needed" : "Position"}: ${m.choice}`] : [], ...m.message ? ["", "Message:", m.message] : [], "", "Press Reply to answer this person. Please follow up within 24 hours."].join("\n")
      });
      const save = async (body) => {
        const id = randomUUID();
        await q("insert into messages(id,body) values($1,$2)", [id, vault.seal({ ...read(body), at: now() }, "message:" + id)]);
        return id;
      };
      let running = null;
      const work = async () => {
        if (cfg.noMail) return;
        for (; ; ) {
          const [r] = await q(`update messages set attempts=attempts+1, next_at=now()+interval '5 minutes' where id=(select id from messages where status='pending' and next_at<=now() order by created_at limit 1 for update skip locked) returning *`);
          if (!r) return;
          try {
            await transport.sendMail(build(r.id, vault.open(r.body, "message:" + r.id)));
            await q(`update messages set status='sent', sent_at=now() where id=$1`, [r.id]);
          } catch (e) {
            await q(`update messages set next_at=now()+$2*interval '1 minute' where id=$1`, [r.id, Math.min(360, 2 ** Math.min(r.attempts, 9))]);
            log.error("website message not emailed yet:", e.code || "send error");
          }
        }
      };
      return { save, run: () => running = running || work().finally(() => {
        running = null;
      }), tidy: () => q(`delete from messages where status='sent' and sent_at<now()-interval '90 days'`) };
    };
  }
});

// ../server/src/app.js
var require_app = __commonJS({
  "../server/src/app.js"(exports2, module2) {
    "use strict";
    var path2 = require("path");
    var fs2 = require("fs");
    var { randomUUID } = require("crypto");
    var { timingSafeEqual } = require("crypto");
    var express = require("express");
    var { create: disposition } = require("content-disposition");
    var QR = require("qrcode");
    var PDFDocument = require("pdfkit");
    var S = require_sheet();
    var backups = { status: require_backup_status() };
    var Pdf = require_pdf();
    var sec = require_secure();
    var makeMail = require_mail();
    var makeBin = require_bin();
    var PUB = path2.join(__dirname, "../public");
    var local = () => ({ body: fs2.readFileSync(PUB + "/fonts/Inter_400Regular.ttf"), bold: fs2.readFileSync(PUB + "/fonts/Inter_700Bold.ttf"), script: fs2.readFileSync(PUB + "/fonts/Whisper_400Regular.ttf"), logo: fs2.readFileSync(PUB + "/logo.png") });
    var Stop = class extends Error {
      constructor(status, msg, extra) {
        super(msg);
        this.status = status;
        this.extra = extra;
      }
    };
    var UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    module2.exports = ({ pool: pool2, cfg, transport, now = () => Date.now(), log = console }) => {
      const H = cfg.hosted;
      let files;
      const renderPdf = async (rec) => Buffer.concat(await Pdf.render(PDFDocument, rec, await (files = files || (H ? H.assets().catch((e) => {
        files = null;
        throw e;
      }) : local()))));
      const vault = sec.vault(cfg.dataKey), mail = makeMail({ pool: pool2, vault, transport, cfg, log });
      const both = { ...mail, run: () => Promise.all([mail.run(), site.run()]) };
      const q = async (sql, args, db) => (await (db || pool2).query(sql, args)).rows;
      const tx = async (fn) => {
        const c = await pool2.connect();
        try {
          await c.query("begin");
          const r = await fn(c);
          await c.query("commit");
          return r;
        } catch (e) {
          await c.query("rollback");
          throw e;
        } finally {
          c.release();
        }
      };
      const audit = (req, action, target, db) => q("insert into audit(admin_id,action,target,ip) values($1,$2,$3,$4)", [req.user ? req.user.id : null, action, target || null, req.ip], db);
      const text = (v, max, label) => {
        v = typeof v === "string" ? v.trim() : "";
        if (!v || v.length > max) throw new Stop(400, `${label} is required (up to ${max} characters)`);
        return v;
      };
      const goodPassword = (v) => {
        if (typeof v !== "string" || v.length < 10 || v.length > 200) throw new Stop(400, "Use a password of at least 10 characters");
        return v;
      };
      const site = require_messages()({ q, vault, transport, cfg, now, log, Stop });
      const app2 = express();
      app2.disable("x-powered-by");
      app2.set("trust proxy", cfg.trustProxy ?? 1);
      if (H) app2.use((req, res, next) => {
        Object.defineProperty(req, "ip", { value: H.ip(req) });
        next();
      });
      app2.use((req, res, next) => {
        res.set({
          "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; manifest-src 'self'",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "Strict-Transport-Security": "max-age=31536000"
        });
        next();
      });
      if (H) app2.use((req, res, next) => {
        const from = req.get("Origin");
        res.vary("Origin");
        if (!from) return next();
        if (!H.origins.includes(from)) return res.status(403).json({ message: "Request refused" });
        res.set({ "Access-Control-Allow-Origin": from, "Access-Control-Allow-Headers": "content-type, x-hayer, x-key, x-session", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE", "Access-Control-Max-Age": "3600" });
        if (req.method === "OPTIONS") return res.status(204).end();
        next();
      });
      const at = H ? H.base : "";
      app2.get(at + "/healthz/backup", async (req, res) => {
        const s = await backups.status(pool2);
        const ok = s.warnings.length === 0 && s.state !== "failed";
        res.status(ok ? 200 : 503).send(ok ? "ok" : "check");
      });
      app2.get(at + "/healthz", (req, res, next) => q("select 1").then(() => res.send("ok"), next));
      if (!H) app2.use(express.static(PUB, { index: "index.html", maxAge: 0, setHeaders: (res, f) => {
        if (f.endsWith(".pdf")) res.set("Content-Security-Policy", "frame-ancestors 'none'");
      } }));
      app2.post(at + "/hooks/email", express.json({ limit: "20kb" }), async (req, res) => {
        const want = Buffer.from(sec.sha("Bearer " + (cfg.reportKey || ""))), got = Buffer.from(sec.sha(req.get("Authorization") || ""));
        if (!cfg.reportKey || !timingSafeEqual(want, got)) return res.status(404).end();
        res.status(await mail.report((req.body || {}).messageId, (req.body || {}).event) ? 200 : 422).end();
      });
      if (H) app2.post(at + "/hooks/tick", async (req, res) => {
        if (!timingSafeEqual(Buffer.from(sec.sha(H.tickKey)), Buffer.from(sec.sha(req.get("X-Tick") || "")))) return res.status(404).end();
        res.json({});
        H.after(H.tick({ mail: both, tidy }));
      });
      const api = express.Router();
      app2.use(at + "/api", api);
      api.use((req, res, next) => {
        res.set("Cache-Control", "no-store");
        if (req.method !== "GET" && req.get("X-Hayer") !== "1") return next(new Stop(403, "Request refused"));
        next();
      });
      api.use(express.json({ limit: "3mb" }));
      api.use(async (req, res, next) => {
        const m = H ? /^([\w-]{43})$/.exec(req.get("X-Session") || "") : /(?:^|;\s*)hts=([\w-]+)/.exec(req.headers.cookie || "");
        if (!m) return next();
        req.sid = sec.sha(m[1]);
        const quiet = req.method === "GET" && (req.path === "/office/pulse" || req.query.quiet === "1");
        const [u] = await q(`update sessions s set seen=${quiet ? "s.seen" : "now()"} from admins u where s.hash=$1 and u.id=s.admin_id and u.active and s.expires>now() and s.seen>now()-interval '30 minutes'
      returning u.id,u.name,u.username,u.email,u.manager,u.must_change,u.totp_on`, [req.sid]);
        req.user = u;
        next();
      });
      const counts = /* @__PURE__ */ new Map();
      if (!H) setInterval(() => counts.clear(), 15 * 6e4).unref();
      const limit = (name, max) => H ? async (req, res, next) => {
        const [x] = await q(`insert into rates(k,n,until) values($1,1,now()+interval '15 minutes') on conflict(k) do update set n=case when rates.until<now() then 1 else rates.n+1 end, until=case when rates.until<now() then excluded.until else rates.until end returning n`, [vault.index(`${name}|${req.ip}`)]);
        next(x.n > max * (cfg.limitFactor || 1) ? new Stop(429, "Too many tries from this connection. Wait 15 minutes, or call the office at 216-290-6800.") : void 0);
      } : (req, res, next) => {
        const k = name + req.ip, n = (counts.get(k) || 0) + 1;
        counts.set(k, n);
        next(n > max * (cfg.limitFactor || 1) ? new Stop(429, "Too many tries from this connection. Wait 15 minutes, or call the office at 216-290-6800.") : void 0);
      };
      api.post("/message", limit("message", 12), async (req, res) => {
        if ((req.body || {}).extra) return res.json({ ok: true });
        await site.save(req.body);
        const go = site.run();
        if (H) H.after(go);
        go.catch((e) => log.error("website messages:", e.message));
        res.json({ ok: true });
      });
      const draftDays = 14, need = async (req, db) => {
        const key = req.get("X-Key") || "";
        const [r] = UUID.test(req.params.id) && key ? await q(`select * from sheets where id=$1 and key_hash=$2 and key_expires>now()${db ? " for update" : ""}`, [req.params.id, sec.sha(key)], db) : [];
        if (!r) throw new Stop(404, "This timesheet is no longer open on this device. If it was submitted, the office has it.");
        return r;
      };
      const lastSub = async (id, db) => (await q(`select b.*, o.status mail from submissions b left join lateral(select status from outbox where submission_id=b.id order by id desc limit 1) o on true where b.sheet_id=$1 order by b.version desc limit 1`, [id], db))[0];
      const mine = async (r) => {
        const out = { id: r.id, type: r.type, status: r.status === "approved" ? "submitted" : r.status, rev: r.rev, version: r.version, now: now() };
        if (out.status === "submitted") {
          const b = await lastSub(r.id), rec = vault.open(b.record, b.id);
          return { ...out, data: rec.data, no: rec.no, submittedAt: rec.submittedAt, mail: { status: b.mail } };
        }
        if (r.status === "returned") {
          const b = await lastSub(r.id), [d] = await q("select reason from decisions where submission_id=$1", [b.id]);
          out.reason = vault.open(d.reason, b.id);
        }
        return { ...out, data: vault.open(r.data, r.id) };
      };
      api.post("/sheets", limit("new", 80), async (req, res) => {
        const type = (req.body || {}).type;
        if (!["daily", "weekly"].includes(type)) throw new Stop(400, "Choose a daily or weekly timesheet");
        const id = randomUUID(), key = sec.token();
        const [r] = await q(`insert into sheets(id,key_hash,key_expires,type,data) values($1,$2,now()+$3*interval '1 day',$4,$5) returning *`, [id, sec.sha(key), draftDays, type, vault.seal(S.empty(type, ""), id)]);
        res.json({ ...await mine(r), key });
      });
      api.get("/sheets/:id", limit("open", 600), async (req, res) => res.json(await mine(await need(req))));
      const edit = async (req, r, db) => {
        if (!["draft", "returned"].includes(r.status)) throw new Stop(409, "This timesheet was already submitted");
        if (r.rev !== req.body.rev) throw new Stop(409, "This timesheet was changed in another window. Reload to see the latest.");
        const data = S.clean(r.type, req.body.data, vault.open(r.data, r.id), new Date(now()).toISOString());
        await q(`update sheets set data=$2, rev=rev+1, updated_at=now(), key_expires=greatest(key_expires, now()+$3*interval '1 day') where id=$1`, [r.id, vault.seal(data, r.id), r.version ? 0 : Math.max(draftDays, Math.min(60, Math.ceil((Date.parse((data.end || data.start || "2000-01-01") + "T00:00:00Z") - now()) / 864e5) + draftDays))], db);
        return data;
      };
      api.put("/sheets/:id", limit("save", 2500), async (req, res) => res.json(await tx(async (db) => {
        const r = await need(req, db);
        await edit(req, r, db);
        return { rev: r.rev + 1 };
      })));
      api.delete("/sheets/:id", async (req, res) => {
        const r = await need(req);
        if (r.version) throw new Stop(409, "Submitted timesheets are permanent");
        await q("delete from sheets where id=$1 and version=0", [r.id]);
        res.json({});
      });
      const UNKNOWN = "00000000-0000-4000-8000-000000000001", neat = (v) => v.trim().replace(/\s+/g, " "), spell = (v) => vault.index("client:" + S.nameKey(v));
      const allFolders = async (db) => (await q("select * from folders order by created_at", [], db)).map((c) => ({ id: c.id, kind: c.kind, name: c.kind === "unknown" ? "UNKNOWN TIMESHEETS" : vault.open(c.name, "folder:" + c.id), parent: c.parent, createdAt: c.created_at, inactiveAt: c.inactive_at }));
      const newFolder = async (kind, name, parent, db) => {
        if (kind === "client" && !S.fullName(name)) throw new Stop(400, "Enter the client’s first and last name");
        if (kind === "client" && (await q("select 1 from spellings where name_key=$1", [spell(name)], db)).length) throw new Stop(409, "There is already a folder for that client name");
        const id = randomUUID();
        await q("insert into folders(id,kind,name,parent) values($1,$2,$3,$4)", [id, kind, vault.seal(neat(name), "folder:" + id), parent || null], db);
        if (kind === "client") await q("insert into spellings values($1,$2)", [spell(name), id], db);
        return id;
      };
      const folderFor = async (name, db) => {
        const [hit] = await q("select folder_id from spellings where name_key=$1", [spell(name)], db);
        if (hit) return { id: hit.folder_id };
        if (!S.fullName(name)) return { id: UNKNOWN, why: "name" };
        const like = (await allFolders(db)).find((c) => c.kind === "client" && S.similar(c.name, name));
        if (like) return { id: UNKNOWN, why: "similar", suggest: like.id };
        return { id: UNKNOWN, why: "new" };
      };
      const claim = async (id, db) => {
        const f = (await allFolders(db)).find((x) => x.id === id), keys = new Set((await q("select name_key from spellings where folder_id=$1", [id], db)).map((x) => x.name_key));
        let moved = 0;
        for (const w of await q("select s.id, s.why, s.suggest, b.id sub, b.summary from sheets s join submissions b on b.sheet_id=s.id and b.version=s.version where s.folder_id=$1", [UNKNOWN], db)) {
          const n = vault.open(w.summary, "sum:" + w.sub).client;
          if (keys.has(spell(n))) {
            await q("update sheets set folder_id=$2, why=null, suggest=null where id=$1", [w.id, id], db);
            moved++;
          } else if (!w.suggest && w.why !== "name" && S.similar(f.name, n)) await q(`update sheets set why='similar', suggest=$2 where id=$1`, [w.id, id], db);
        }
        return moved;
      };
      const fileIt = async (req, db, r, data, office, entered, folder) => {
        const last = r.version ? await lastSub(r.id, db) : null, was = last && vault.open(last.record, last.id).data.client, key = vault.index(S.nameKey(data.caregiver)), spans = S.spans(r.type, data);
        const to = folder ? { id: folder } : last && S.nameKey(was) === S.nameKey(data.client) ? { id: r.folder_id, why: r.why, suggest: r.suggest } : await folderFor(data.client, db);
        if (office && to.why === "similar" && to.suggest === r.folder_id) {
          to.id = r.folder_id;
          to.why = to.suggest = null;
        }
        for (const o of await q(`select b.id, b.summary, s.folder_id from sheets s join submissions b on b.sheet_id=s.id and b.version=s.version where s.caregiver_key=$1 and s.id<>$2 and s.status in('submitted','approved') and s.start between $3::date-8 and $3::date+8`, [key, r.id, data.start], db)) {
          const x = vault.open(o.summary, "sum:" + o.id);
          if (!S.overlap(spans, x.spans)) continue;
          if (S.nameKey(x.client) === S.nameKey(data.client) || to.id !== UNKNOWN && o.folder_id === to.id) throw new Stop(409, office || entered ? "Not saved: another timesheet for this caregiver and client already covers some of these hours." : "Not submitted: the office already has a timesheet for this caregiver and client covering some of these hours. If that one is wrong, call the office at 216-290-6800.", { duplicate: true });
        }
        const id = randomUUID(), at2 = new Date(now()), rec = { type: r.type, data, version: r.version + 1, no: sec.subNo(S.local(now()).date), submittedAt: at2.toISOString(), ...entered ? { entered } : {}, ...office ? { office } : {} }, kept = office && !entered ? await signedPdf(r.id, db) : null, pdf = kept ? kept.pdf : await renderPdf(rec);
        await q("insert into submissions values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, r.id, rec.version, rec.no, to.id, at2, data.start, vault.seal(rec, id), vault.seal(S.summary(rec), "sum:" + id)], db);
        await q("insert into documents values($1,$2,$3)", [id, vault.sealBytes(pdf, "pdf:" + id), sec.sha(pdf)], db);
        if (!office) await comeBack(key, db);
        await q(`update sheets set status='submitted', version=$2, caregiver_key=$3, start=$4, folder_id=$5, why=$6, suggest=$7, data=$8, rev=rev+1, key_expires=now()+$9*interval '1 minute' where id=$1`, [r.id, rec.version, key, data.start, to.id, to.why || null, to.suggest || null, vault.seal(data, r.id), office || entered ? 0 : 30], db);
        await q("insert into outbox(submission_id) values($1)", [id], db);
        await audit(req, office ? "corrected timesheet" : entered ? "added timesheet for a client" : "timesheet submitted", rec.no, db);
        return id;
      };
      const emailNow = () => Promise.race([mail.run().catch((e) => log.error(e.message)), new Promise((z) => setTimeout(z, 6e3))]);
      api.post("/sheets/:id/submit", limit("submit", 60), async (req, res) => {
        await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          const r = await need(req, db);
          if (r.status === "submitted") return;
          const d = await edit(req, r, db), left = S.problems(r.type, d, now());
          if (left.length) throw new Stop(422, "Some items still need to be completed", { problems: left });
          await fileIt(req, db, r, S.finalData(r.type, d));
        });
        await emailNow();
        res.json(await mine(await need(req)));
      });
      api.post("/sheets/:id/split", limit("submit", 60), async (req, res) => {
        const out = await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          const r = await need(req, db), i = req.body.day;
          if (r.type !== "weekly" || r.version || r.status !== "draft") throw new Stop(409, "This timesheet was already submitted");
          const d = await edit(req, r, db);
          if (!Number.isInteger(i) || !d.days[i] || !d.days[i].on || !S.isDate(d.start)) throw new Stop(400, "Choose the service days again");
          const one = S.oneDay(d, i), left = S.problems("daily", one, now());
          if (left.length) throw new Stop(422, "Some items still need to be completed", { problems: left });
          const id = randomUUID(), key = sec.token(), [n2] = await q(`insert into sheets(id,key_hash,key_expires,type,data) values($1,$2,now(),'daily',$3) returning *`, [id, sec.sha(key), vault.seal(one, id)], db);
          await fileIt(req, db, n2, S.finalData("daily", one));
          d.days[i] = S.emptyDay(false);
          if (S.worked(d).length) await q("update sheets set data=$2 where id=$1", [r.id, vault.seal(d, r.id)], db);
          else await q("delete from sheets where id=$1 and version=0", [r.id], db);
          return { rev: r.rev + 1, id, key };
        });
        await emailNow();
        const [n] = await q("select * from sheets where id=$1", [out.id]);
        res.json({ rev: out.rev, sheet: { ...await mine(n), key: out.key } });
      });
      const sendPdf = async (req, res, b) => {
        const rec = vault.open(b.record, b.id), x = rec.office && !rec.entered ? await signedPdf(b.sheet_id) : { pdf: vault.openBytes((await q("select pdf from documents where submission_id=$1", [b.id]))[0].pdf, "pdf:" + b.id) };
        res.set({ "Content-Type": "application/pdf", "Content-Disposition": disposition(S.fileName(x.data ? { type: rec.type, data: x.data } : rec), { type: req.query.download ? "attachment" : "inline" }), "Content-Security-Policy": "frame-ancestors 'none'" }).send(x.pdf);
      };
      api.get("/sheets/:id/pdf", async (req, res) => {
        const r = await need(req);
        if (r.status !== "submitted") throw new Stop(404, "Submit the timesheet first");
        await sendPdf(req, res, await lastSub(r.id));
      });
      const me = (u) => ({ user: u && { name: u.name, username: u.username, email: u.email, manager: u.manager, mustChange: u.must_change, twoStep: u.totp_on }, now: now() });
      const admin = (req, res, next) => next(!req.user ? new Stop(401, "Please sign in") : req.user.must_change ? new Stop(403, "Choose your own password first", { mustChange: true }) : void 0);
      const manager = (req, res, next) => admin(req, res, (e) => next(e || (req.user.manager ? void 0 : new Stop(403, "Only a lead administrator can do this"))));
      const USERNAME = /^[a-z0-9._@-]{3,60}$/;
      const dummy = sec.hashPassword("not a real password");
      api.post("/login", limit("login", 60), async (req, res) => {
        const { username, password, code } = req.body || {}, bad = new Stop(401, "Incorrect email or password. Please verify your information and try again.");
        const [u] = await q("select * from admins where username=$1", [String(username || "").trim().toLowerCase()]);
        const ok = await sec.checkPassword(String(password || "").slice(0, 200), u ? u.pw : await dummy);
        if (!u || !u.active || u.locked_until && u.locked_until > /* @__PURE__ */ new Date()) throw bad;
        const fail = async (e) => {
          await q(`update admins set fails=case when fails>=5 then 0 else fails+1 end, locked_until=case when fails>=5 then now()+interval '15 minutes' else locked_until end where id=$1`, [u.id]);
          await audit(req, "sign-in failed", u.username);
          throw e;
        };
        if (!ok) await fail(bad);
        if (u.totp_on) {
          if (!code) return res.json({ needCode: true });
          const step = sec.checkTotp(vault.open(u.totp, "totp:" + u.id), String(code).replace(/\s/g, ""), Number(u.totp_step), Date.now());
          if (!step || !(await q("update admins set totp_step=$2 where id=$1 and totp_step<$2 returning id", [u.id, step])).length) await fail(new Stop(401, "That code is not right. Codes change every 30 seconds and work once."));
        }
        await q("update admins set fails=0, locked_until=null where id=$1", [u.id]);
        const t = sec.token();
        req.user = u;
        await q(`insert into sessions values($1,$2,now(),now()+interval '12 hours')`, [sec.sha(t), u.id]);
        await q("delete from sessions where expires<now()");
        await audit(req, "signed in");
        if (H) return res.json({ ...me(u), session: t });
        res.cookie("hts", t, { httpOnly: true, secure: cfg.secureCookie !== false, sameSite: "strict", path: "/" });
        res.json(me(u));
      });
      api.post("/logout", async (req, res) => {
        if (req.user) await audit(req, "signed out");
        if (req.sid) await q("delete from sessions where hash=$1", [req.sid]);
        res.clearCookie("hts");
        res.json({});
      });
      api.get("/me", (req, res) => res.json(me(req.user)));
      api.post("/password", async (req, res) => {
        if (!req.user) throw new Stop(401, "Please sign in");
        const pw = goodPassword(req.body.next), [u] = await q("select pw from admins where id=$1", [req.user.id]);
        if (!await sec.checkPassword(String(req.body.current || ""), u.pw)) throw new Stop(400, "Your current password is not right");
        if (pw === req.body.current) throw new Stop(400, "Choose a different password");
        await q("update admins set pw=$2, must_change=false where id=$1", [req.user.id, await sec.hashPassword(pw)]);
        await q("delete from sessions where admin_id=$1 and hash<>$2", [req.user.id, req.sid]);
        await audit(req, "password changed");
        res.json(me({ ...req.user, must_change: false }));
      });
      const recover = async (req, email2) => {
        if (!cfg.recoveryEmails.includes(email2)) return audit(req, "recovery refused: not an approved email");
        const list = await q("select id, name, username from admins where active order by username"), made = [];
        await tx(async (db) => {
          for (const u of list) {
            const t = sec.token();
            await q("delete from resets where admin_id=$1", [u.id], db);
            await q(`insert into resets values($1,$2,now()+interval '30 minutes')`, [sec.sha(t), u.id], db);
            await audit(req, "username or password recovery requested", u.username, db);
            made.push(`User ID: ${u.username}
${cfg.publicUrl}/#reset-${t}`);
          }
        });
        if (made.length) await transport.sendMail({ from: cfg.mailFrom, to: email2, subject: "Hayer Home Healthcare – password reset", text: `Someone asked to reset the Office Administrator password.

Open the link to choose a new password. You can also change the user ID there. It works once, for 30 minutes.

${made.join("\n\n")}

If nobody in the office asked for this, ignore this email. Nothing has changed.` });
      };
      api.post("/forgot", limit("forgot", 10), (req, res) => {
        const email2 = String((req.body || {}).email || "").slice(0, 200).trim().toLowerCase();
        res.json({});
        const done = recover(req, email2).catch((e) => log.error("recovery email not sent:", e.code || "error"));
        if (H) H.after(done);
      });
      api.post("/reset", limit("reset", 30), async (req, res) => {
        const hash = await sec.hashPassword(goodPassword(req.body.password)), want = String(req.body.username || "").trim().toLowerCase();
        if (want && !USERNAME.test(want)) throw new Stop(400, "User IDs use at least 3 letters, numbers, dots or dashes");
        await tx(async (db) => {
          const [r] = await q("delete from resets where hash=$1 and expires>now() returning admin_id", [sec.sha(String(req.body.token || ""))], db);
          if (!r) throw new Stop(400, "This recovery link has expired or was already used. Ask for a new one.");
          if (want && (await q("select 1 from admins where username=$1 and id<>$2", [want, r.admin_id], db)).length) throw new Stop(409, "Choose a different user ID");
          const [u] = await q(`update admins set pw=$2, username=coalesce(nullif($3,''),username), must_change=false, fails=0, locked_until=null where id=$1 and active returning username`, [r.admin_id, hash, want], db);
          if (!u) throw new Stop(400, "This recovery link has expired or was already used. Ask for a new one.");
          await q("delete from sessions where admin_id=$1", [r.admin_id], db);
          await audit(req, want ? "username and password reset" : "password reset", u.username, db);
        });
        res.json({});
      });
      const LIST = `select b.id, b.sheet_id, b.version, s.folder_id, s.why, s.suggest, b.summary, s.version latest, d.action, case when o.delivered_at is not null then 'delivered' else o.status end mail, o.sent_at, o.delivered_at, o.attempts, o.last_error, o.next_at from submissions b join sheets s on s.id=b.sheet_id left join decisions d on d.submission_id=b.id
    left join lateral(select * from outbox where submission_id=b.id order by id desc limit 1) o on true`;
      const brief = (b) => ({ id: b.id, sheetId: b.sheet_id, clientId: b.folder_id, why: b.why, suggest: b.suggest, ...vault.open(b.summary, "sum:" + b.id), status: b.version < b.latest ? "replaced" : b.action || "submitted", mail: { status: b.mail, at: b.sent_at, deliveredAt: b.delivered_at, attempts: b.attempts, error: b.last_error, nextAt: b.next_at } });
      const fullList = async (db) => S.flagOverlaps((await q(`${LIST} order by b.submitted_at desc`, [], db)).map(brief)), records = async (db) => (await fullList(db)).map(S.listed);
      const staff = async (list) => {
        const read = () => q("select * from caregivers"), names = new Map(list.map((r) => [vault.index(S.nameKey(r.caregiver)), r.caregiver]));
        let rows = await read();
        const have = new Set(rows.map((r) => r.name_key));
        let added = false;
        for (const [k, name] of names) if (!have.has(k)) {
          const id = randomUUID();
          await q("insert into caregivers(id,name_key,info) values($1,$2,$3) on conflict do nothing", [id, k, vault.seal({ name: neat(name), phone: "", email: "", notes: "", clients: [] }, "cg:" + id)]);
          added = true;
        }
        if (added) rows = await read();
        return rows.map((r) => ({ id: r.id, inactiveAt: r.inactive_at, ...vault.open(r.info, "cg:" + r.id) })).filter((c) => !c.gone);
      };
      const comeBack = async (key, db) => {
        const [r] = await q("select * from caregivers where name_key=$1", [key], db);
        if (r && vault.open(r.info, "cg:" + r.id).gone) await q("delete from caregivers where id=$1", [r.id], db);
      };
      const pulse = async () => {
        const [x] = await q(`select md5(concat_ws('|',
      (select count(*) from submissions),
      (select concat(count(*) filter(where status='draft'), max(floor(extract(epoch from updated_at)/30)) filter(where status='draft'), md5(string_agg(concat(id,status,version,folder_id,why), ',' order by id) filter(where status<>'draft'))) from sheets),
      (select md5(string_agg(concat(id,status,delivered_at), ',' order by id)) from outbox),
      (select concat(count(*), max(at)) from decisions),
      (select md5(string_agg(concat(id,kind,parent,md5(name),inactive_at), ',' order by id)) from folders),
      (select concat(count(*), max(updated_at)) from caregivers),
      (select concat(count(*), max(updated_at)) from payroll_open),
      (select concat(count(*), max(finished_at)) from payroll_history),
      (select concat(count(*), max(at)) from bin),
      (select md5(string_agg(value::text, ',' order by id)) from office_prefs))) as v`);
        return x.v;
      };
      const everything = async () => {
        const mark = await pulse();
        const drafts = (await q(`select id, type, data, updated_at from sheets where status in('draft','returned') and updated_at>now()-interval '30 days' order by updated_at desc limit 200`)).map((r) => ({ type: r.type, data: vault.open(r.data, r.id), updatedAt: r.updated_at })).filter((r) => r.data.caregiver.trim() && r.data.client.trim());
        const list = await records();
        return {
          now: now(),
          can: 2,
          pulse: mark,
          office: cfg.officeEmail,
          prefs: await mail.prefs(),
          records: list,
          folders: await allFolders(),
          caregivers: await staff(list),
          bin: await bin.list(),
          unfinished: drafts.map((r) => ({ type: r.type, caregiver: r.data.caregiver, client: r.data.client, dates: S.datesText(r.type, r.data), updatedAt: r.updatedAt }))
        };
      };
      api.get("/office/all", admin, async (req, res) => res.json(await everything()));
      api.get("/office/pulse", admin, async (req, res) => res.json({ v: await pulse() }));
      const sub = async (req, db) => {
        const [b] = UUID.test(req.params.id) ? await q(`${LIST.replace("b.summary", "b.summary, b.record")} where b.id=$1`, [req.params.id], db) : [];
        if (!b) throw new Stop(404, "Timesheet not found");
        return b;
      };
      const signedBy = async (sheetId, db) => {
        for (const x of await q("select id, record from submissions where sheet_id=$1 order by version desc", [sheetId], db)) {
          const r = vault.open(x.record, x.id);
          if (!r.office && !r.entered) return { id: x.id, data: r.data };
        }
      }, signedData = async (...a) => (await signedBy(...a) || {}).data;
      const signedPdf = async (sheetId, db) => {
        const x = await signedBy(sheetId, db), [d] = await q("select pdf from documents where submission_id=$1", [x.id], db);
        return { ...x, pdf: vault.openBytes(d.pdf, "pdf:" + x.id) };
      };
      const detail = async (id) => {
        const b = await sub({ params: { id } }), [d] = await q("select * from decisions where submission_id=$1", [id]), rec = vault.open(b.record, b.id), was = rec.office && !rec.entered ? await signedBy(b.sheet_id) : null;
        return {
          ...brief(b),
          spans: void 0,
          data: rec.data,
          office: rec.office || null,
          entered: rec.entered || null,
          signed: was && was.data,
          signedId: was && was.id,
          fileName: S.fileName(was ? { type: rec.type, data: was.data } : rec),
          decision: d ? { action: d.action, by: d.by_name, at: d.at, reason: d.reason ? vault.open(d.reason, id) : "" } : null,
          versions: await q('select id, version, submitted_at "submittedAt" from submissions where sheet_id=$1 order by version', [b.sheet_id]),
          now: now()
        };
      };
      api.get("/office/subs/:id", admin, async (req, res) => {
        const x = await detail(req.params.id);
        await audit(req, "viewed timesheet", x.no);
        res.json(x);
      });
      api.get("/office/subs/:id/pdf", admin, async (req, res) => {
        const b = await sub(req);
        await audit(req, req.query.download ? "downloaded PDF" : "opened PDF", vault.open(b.record, b.id).no);
        await sendPdf(req, res, b);
      });
      const decide = (action) => async (req, res) => {
        const reason = action === "returned" ? text(req.body.reason, 500, "A reason") : "";
        let link;
        await tx(async (db) => {
          const b = await sub(req, db), [s] = await q("select * from sheets where id=$1 for update", [b.sheet_id], db);
          if (s.status !== "submitted" || s.version !== b.version) throw new Stop(409, "This timesheet has changed. Reload to see the latest.");
          await q("insert into decisions values($1,$2,$3,$4,$5,$6)", [b.id, action, reason ? vault.seal(reason, b.id) : null, req.user.name, req.user.id, new Date(now())], db);
          if (action === "returned") {
            const key = sec.token();
            link = `${cfg.publicUrl}/#fix-${s.id}-${key}`;
            await q(`update sheets set status='returned', rev=rev+1, key_hash=$2, key_expires=now()+interval '7 days' where id=$1`, [s.id, sec.sha(key)], db);
          } else await q(`update sheets set status='approved' where id=$1`, [s.id], db);
          await audit(req, action + " timesheet", vault.open(b.record, b.id).no, db);
        });
        res.json({ ...await detail(req.params.id), link });
      };
      api.post("/office/subs/:id/approve", admin, decide("approved"));
      api.post("/office/subs/:id/return", admin, decide("returned"));
      api.post("/office/subs/:id/correct", admin, async (req, res) => {
        const reason = req.body.reason ? text(req.body.reason, 200, "A reason for the correction") : "";
        const id = await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          const b = await sub(req, db), [s] = await q("select * from sheets where id=$1 for update", [b.sheet_id], db);
          if (!["submitted", "approved", "returned"].includes(s.status) || s.version !== b.version) throw new Stop(409, "This timesheet has changed. Reload to see the latest.");
          const { data: prev, entered } = vault.open(b.record, b.id), iso = new Date(now()).toISOString(), data = entered ? S.officeEntry(s.type, req.body.data, iso) : S.officeFix(s.type, req.body.data, [prev, await signedData(s.id, db)], iso), left = (entered ? S.officeProblems : S.problems)(s.type, data, now());
          if (left.some((x) => /Sig$/.test(x.field))) throw new Stop(422, "A day without signatures cannot be added here. Use “Request a correction” so the caregiver and client can sign it.");
          if (left.length) throw new Stop(422, left[0].msg, { problems: left });
          if (entered) {
            const { twin } = S.clash((await records(db)).filter((x) => x.clientId === s.folder_id && x.sheetId !== s.id), data, s.type);
            if (twin) throw new Stop(409, S.clashText(twin, true));
          }
          const list = S.changes(s.type, prev, data);
          if (!list.length) throw new Stop(400, "Nothing was changed");
          return fileIt(req, db, s, data, { by: req.user.name, at: new Date(now()).toISOString(), reason, changes: list }, entered);
        });
        await emailNow();
        res.json(await detail(id));
      });
      api.post("/office/subs/:id/link", admin, async (req, res) => {
        const b = await sub(req), key = sec.token(), [s] = await q(`update sheets set key_hash=$3, key_expires=now()+interval '7 days' where id=$1 and version=$2 and status='returned' returning id`, [b.sheet_id, b.version, sec.sha(key)]);
        if (!s) throw new Stop(409, "This timesheet is not waiting for a correction");
        await audit(req, "made a new correction link", vault.open(b.record, b.id).no);
        res.json({ ...await detail(b.id), link: `${cfg.publicUrl}/#fix-${s.id}-${key}` });
      });
      api.post("/office/subs/:id/email", admin, async (req, res) => {
        const b = await sub(req);
        if (["sent", "delivered"].includes(b.mail)) await q("insert into outbox(submission_id) values($1)", [b.id]);
        else await q(`update outbox set status='pending', attempts=0, next_at=now() where submission_id=$1 and status<>'sent'`, [b.id]);
        await audit(req, "sent email again", vault.open(b.record, b.id).no);
        await mail.run();
        res.json(await detail(b.id));
      });
      api.post("/office/export", manager, async (req, res) => {
        const ids = new Set(Array.isArray(req.body.ids) ? req.body.ids : []), rows = (await records()).filter((r) => ids.has(r.id));
        await audit(req, "exported records", `${rows.length} timesheets`);
        res.json({ csv: S.csv(rows) });
      });
      const filing = (fn) => async (req, res) => {
        const extra = await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          return fn(req, db, await allFolders(db));
        });
        res.json({ ...await everything(), ...extra });
      };
      const pick = (l, id) => l.find((c) => c.id === id) || (() => {
        throw new Stop(404, "Folder not found");
      })();
      const place = (l, id, parent) => {
        if (!parent) return null;
        for (let p = pick(l, parent); p; p = p.parent && pick(l, p.parent)) if (p.id === id || p.kind === "unknown") throw new Stop(400, "That folder cannot go there");
        return parent;
      };
      const unique = (l, id, name, parent) => {
        if (S.nameKey(name) === "unknown timesheets" || l.some((f) => f.id !== id && (f.parent || null) === (parent || null) && S.nameKey(f.name) === S.nameKey(name))) throw new Stop(409, "A folder with that name is already there");
      };
      api.post("/office/folders", admin, filing(async (req, db, l) => {
        const name = text(req.body.name, S.MAX.name, "A folder name"), kind = req.body.kind === "client" ? "client" : "custom", parent = place(l, null, req.body.parent);
        unique(l, null, name, parent);
        const id = await newFolder(kind, name, parent, db);
        await audit(req, "created folder", id, db);
        return { id, moved: kind === "client" ? await claim(id, db) : 0 };
      }));
      api.post("/office/clients", admin, filing(async (req, db) => {
        const names = [...new Set((Array.isArray(req.body.names) ? req.body.names : []).map((n) => neat(String(n))).filter(Boolean))].map((n) => {
          const m = /^([^,]+),\s*([^,]+)$/.exec(n);
          return m && !/^(jr|sr|i{1,3}|iv|v|md|rn)\.?$/i.test(m[2]) ? `${m[2]} ${m[1]}` : n;
        }), skipped = [];
        let made = 0, moved = 0;
        if (!names.length) throw new Stop(400, "Enter at least one client name");
        if (names.length > 500) throw new Stop(400, "Add up to 500 clients at a time");
        for (const name of names) {
          try {
            if (name.length > S.MAX.name) throw new Stop(400, "That name is too long");
            unique(await allFolders(db), null, name, null);
            const id = await newFolder("client", name, null, db);
            await audit(req, "created folder", id, db);
            made++;
            moved += await claim(id, db);
          } catch (e) {
            if (!(e instanceof Stop)) throw e;
            skipped.push({ name, why: e.message });
          }
        }
        return { made, moved, skipped };
      }));
      api.put("/office/folders/:id", admin, filing(async (req, db, l) => {
        const f = pick(l, req.params.id);
        if (f.kind === "unknown") throw new Stop(400, "UNKNOWN TIMESHEETS cannot be changed");
        const name = text(req.body.name, S.MAX.name, "A folder name"), parent = place(l, f.id, req.body.parent);
        unique(l, f.id, name, parent);
        if (f.kind === "client") {
          const [x] = await q("insert into spellings values($1,$2) on conflict(name_key) do update set name_key=excluded.name_key returning folder_id", [spell(name), f.id], db);
          if (x.folder_id !== f.id) throw new Stop(409, "Another client folder already uses that name");
        }
        await q("update folders set name=$2, parent=$3 where id=$1", [f.id, vault.seal(neat(name), "folder:" + f.id), parent], db);
        await audit(req, S.nameKey(name) === S.nameKey(f.name) ? "moved folder" : "renamed folder", f.id, db);
        return { moved: f.kind === "client" ? await claim(f.id, db) : 0 };
      }));
      api.delete("/office/folders/:id", admin, filing(async (req, db, l) => {
        const f = pick(l, req.params.id);
        if (f.kind === "unknown" || l.some((x) => x.parent === f.id) || (await q("select 1 from sheets where folder_id=$1 limit 1", [f.id], db)).length) throw new Stop(409, "Only an empty folder can be removed. Move what is inside first.");
        await binFolder(f, l, 0, req, db);
      }));
      const paySave = (start, d, db) => q("insert into payroll_open values($1,$2,now()) on conflict(start) do update set value=excluded.value, updated_at=now()", [start, vault.seal(d, "payopen:" + start)], db), payStarts = async (db) => (await q("select start::text s from payroll_open", [], db)).map((r) => r.s);
      const bin = makeBin({ q, vault, audit, folders: allFolders, spell, claim, Stop, now, pay: { done: (db) => payDone(db), draft: (s, db) => payDraft(s, db), save: paySave, starts: payStarts } });
      const binFolder = async (f, l, count, req, db) => {
        if (f.kind === "unknown") throw new Stop(400, "UNKNOWN TIMESHEETS cannot be deleted");
        const tree = [f.id];
        for (const x of tree) tree.push(...l.filter((y) => y.parent === x).map((y) => y.id));
        const ids = (await q("select id from sheets where folder_id=any($1)", [tree], db)).map((r) => r.id);
        if (ids.length !== count) throw new Stop(409, CHANGED);
        const up = f.parent && l.find((x) => x.id === f.parent);
        await bin.keep(req, db, { kind: f.kind === "client" ? "client" : "folder", ref: f.id, ids, tree, show: { name: f.name, inside: up ? up.name : "", folders: tree.slice(1).map((x) => l.find((y) => y.id === x).name), inactive: !!f.inactiveAt } });
        await audit(req, f.kind === "client" ? "moved client to Recycle Bin" : "moved folder to Recycle Bin", f.id, db);
      }, CHANGED = "This changed while you were looking. Close this, check again, then delete.";
      api.post("/office/delete", admin, filing(async (req, db, l) => {
        const { kind, id, count, sheets: too } = req.body;
        if (!UUID.test(id)) throw new Stop(404, "Not found");
        if (kind === "timesheet") {
          const b = await sub(req2(id), db), x = vault.open(b.summary, "sum:" + b.id);
          await bin.keep(req, db, { kind, ref: b.sheet_id, ids: [b.sheet_id], show: { name: x.client } });
          return;
        }
        if (kind === "client") return binFolder(pick(l, id), l, count, req, db);
        if (kind === "caregiver") {
          const [c] = await q("select * from caregivers where id=$1 for update", [id], db), x = c && vault.open(c.info, "cg:" + c.id);
          if (!c || x.gone) throw new Stop(404, "Caregiver not found");
          const ids = (await q("select id from sheets where caregiver_key=$1 and version>0", [c.name_key], db)).map((r) => r.id), pay = {};
          if (ids.length !== count) throw new Stop(409, CHANGED);
          for (const s of await payStarts(db)) {
            const d = await payDraft(s, db);
            if (d.rows && d.rows[c.id]) {
              pay[s] = d.rows[c.id];
              delete d.rows[c.id];
              await paySave(s, d, db);
            }
          }
          const [{ j }] = await q("select to_jsonb(c) j from caregivers c where id=$1", [c.id], db);
          await q("update caregivers set info=$2, updated_at=now() where id=$1", [c.id, vault.seal({ name: x.name, phone: "", email: "", notes: "", clients: [], gone: true }, "cg:" + c.id)], db);
          await bin.keep(req, db, { kind, ref: c.id, ids: too === true ? ids : [], extra: { caregiver: j, pay }, show: { name: x.name, phone: x.phone, email: x.email, notes: x.notes, clients: x.clients.map((i) => (l.find((f) => f.id === i) || {}).name).filter(Boolean), kept: too === true ? 0 : ids.length, inactive: !!c.inactive_at } });
          await audit(req, "moved caregiver to Recycle Bin", c.id, db);
          return;
        }
        throw new Stop(400, "Choose what to delete");
      }));
      const sure = (req) => {
        if (req.body.confirm !== "DELETE") throw new Stop(400, "Type DELETE to confirm");
      };
      api.post("/office/bin/empty", admin, filing(async (req, db) => {
        sure(req);
        await bin.empty(req, db, req.body.ids);
      }));
      api.post("/office/bin/:id/restore", admin, filing((req, db) => bin.restore(req, db, req.params.id)));
      api.post("/office/bin/:id/erase", admin, filing(async (req, db) => {
        sure(req);
        await bin.erase(req, db, req.params.id);
      }));
      const req2 = (id) => ({ params: { id } });
      api.post("/office/folders/:id/timesheets", admin, async (req, res) => {
        const type = req.body.type, reason = text(req.body.reason, 200, "A reason");
        if (!["daily", "weekly"].includes(type)) throw new Stop(400, "Choose a daily or weekly timesheet");
        const id = await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          const f = pick(await allFolders(db), req.params.id);
          if (f.kind !== "client") throw new Stop(400, "Open a client’s folder first");
          const at2 = new Date(now()).toISOString(), data = S.officeEntry(type, { ...req.body.data, client: f.name }, at2), left = S.officeProblems(type, data, now());
          if (left.length) throw new Stop(422, left[0].msg, { problems: left });
          const { twin, other } = S.clash((await records(db)).filter((x) => x.clientId === f.id), data, type), hit = twin || (req.body.sure === true ? null : other);
          if (hit) throw new Stop(409, S.clashText(hit, !!twin), { clash: { id: hit.id, twin: !!twin } });
          const sid = randomUUID(), [r] = await q(`insert into sheets(id,key_hash,key_expires,type,data) values($1,$2,now(),$3,$4) returning *`, [sid, sec.sha(sec.token()), type, vault.seal(data, sid)], db);
          return fileIt(req, db, r, data, null, { by: req.user.name, at: at2, reason }, f.id);
        });
        await emailNow();
        res.json(await detail(id));
      });
      api.post("/office/subs/:id/move", admin, filing(async (req, db, l) => {
        const b = await sub(req, db), rec = vault.open(b.record, b.id), id = req.body.newClient ? await newFolder("client", text(req.body.newClient, S.MAX.name, "The client name"), null, db) : pick(l, req.body.folderId).id;
        if (id === b.folder_id) throw new Stop(409, "It is already in that folder");
        const to = pick(await allFolders(db), id);
        if (req.body.remember === true && to.kind === "client" && S.fullName(rec.data.client)) await q("insert into spellings values($1,$2) on conflict(name_key) do update set folder_id=excluded.folder_id", [spell(rec.data.client), id], db);
        await q("update sheets set folder_id=$2, why=null, suggest=null where id=$1", [b.sheet_id, id], db);
        await audit(req, "moved timesheet to another folder", rec.no, db);
        if (to.kind === "client") await claim(id, db);
        return { id };
      }));
      api.put("/office/status", admin, filing(async (req, db, l) => {
        const { kind, id, active } = req.body;
        if (typeof active !== "boolean" || !["client", "caregiver"].includes(kind)) throw new Stop(400, "Choose Active or Inactive");
        if (!UUID.test(id)) throw new Stop(404, "Not found");
        if (kind === "client") {
          if (pick(l, id).kind !== "client") throw new Stop(400, "Only a client or a caregiver can be Active or Inactive");
        } else {
          const [c] = await q("select id, info from caregivers where id=$1 for update", [id], db);
          if (!c || vault.open(c.info, "cg:" + c.id).gone) throw new Stop(404, "Caregiver not found");
        }
        const done = await q(`update ${kind === "client" ? "folders set" : "caregivers set updated_at=now(),"} inactive_at=$2 where id=$1 and (inactive_at is null)<>$3 returning id`, [id, active ? null : new Date(now()), active], db);
        if (done.length) await audit(req, `marked ${kind} ${active ? "Active" : "Inactive"}`, id, db);
      }));
      const contact = async (b, db) => {
        const v = (x, max, l) => {
          x = typeof x === "string" ? x.trim() : "";
          if (x.length > max) throw new Stop(400, `${l} is too long`);
          return x;
        }, mailTo = v(b.email, 120, "Email").toLowerCase(), phone = v(b.phone, 40, "Phone");
        if (mailTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailTo)) throw new Stop(400, "Check the email address");
        if (phone && phone.replace(/\D/g, "").length < 10) throw new Stop(400, "Enter the phone number with its area code");
        const ok = new Set((await allFolders(db)).filter((f) => f.kind === "client").map((f) => f.id));
        return { phone, email: mailTo, notes: v(b.notes, 500, "Notes"), clients: [...new Set(Array.isArray(b.clients) ? b.clients : [])].filter((id) => ok.has(id)) };
      };
      api.post("/office/caregivers", admin, async (req, res) => {
        const name = neat(text(req.body.name, S.MAX.name, "The caregiver’s name")), id = randomUUID();
        if (!S.fullName(name)) throw new Stop(400, "Enter the caregiver’s first and last name");
        const info = { name, ...await contact(req.body) };
        await comeBack(vault.index(S.nameKey(name)));
        const [r] = await q("insert into caregivers(id,name_key,info) values($1,$2,$3) on conflict do nothing returning id", [id, vault.index(S.nameKey(name)), vault.seal(info, "cg:" + id)]);
        if (!r) throw new Stop(409, "There is already a record for that caregiver");
        await audit(req, "added caregiver record", id);
        res.json({ ...await everything(), id });
      });
      api.put("/office/caregivers/:id", admin, async (req, res) => {
        await tx(async (db) => {
          const [r] = UUID.test(req.params.id) ? await q("select * from caregivers where id=$1 for update", [req.params.id], db) : [];
          if (!r) throw new Stop(404, "Caregiver not found");
          await q("update caregivers set info=$2, updated_at=now() where id=$1", [r.id, vault.seal({ name: vault.open(r.info, "cg:" + r.id).name, ...await contact(req.body, db) }, "cg:" + r.id)], db);
          await audit(req, "updated caregiver record", r.id, db);
        });
        res.json(await everything());
      });
      const payDone = async (db) => (await q("select start::text s, record from payroll_history order by start desc", [], db)).map((r) => vault.open(r.record, "pay:" + r.s));
      const payDraft = async (start, db) => {
        const [r] = await q("select value from payroll_open where start=$1", [start], db);
        return r ? vault.open(r.value, "payopen:" + start) : null;
      };
      const payView = async (want, db) => {
        const list = await fullList(db), people = await staff(list), done = await payDone(db), open = S.payOpen(done.map((h) => h.start), now()), start = want || open, saved = done.find((h) => h.start === start) || null, drafts = (await q("select start::text s, value from payroll_open", [], db)).map((r) => [r.s, vault.open(r.value, "payopen:" + r.s)]), draft = (drafts.find((d) => d[0] === start) || [])[1] || null, seen = [...done.flatMap((h) => h.seen || []), ...drafts.flatMap((d) => d[1].seen || [])];
        return { now: now(), open, saved, view: saved || S.payroll(start, list, people, draft, now(), S.payGone(start, done, drafts)), history: done.map(S.payBrief), late: S.payLate(done, list, people, seen, now()), seen: draft && draft.seen || [] };
      };
      const payDate = (req) => {
        if (!S.isPay(req.params.start)) throw new Stop(404, "That is not the first day of a pay period");
        return req.params.start;
      };
      api.get("/office/payroll", admin, async (req, res) => res.json(await payView()));
      api.get("/office/payroll/:start", admin, async (req, res) => {
        const v = await payView(payDate(req));
        if (v.saved) await audit(req, "viewed payroll", v.saved.start);
        res.json(v);
      });
      const payTx = (fn) => async (req, res) => {
        const start = payDate(req);
        res.json(await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7001)", [], db);
          if ((await q("select 1 from payroll_history where start=$1", [start], db)).length) throw new Stop(409, "This payroll is finished and cannot be changed");
          return fn(req, db, start);
        }));
      };
      api.put("/office/payroll/:start", admin, payTx(async (req, db, start) => {
        const { id, off } = req.body || {}, was = await payDraft(start, db), d = S.payEdit(was, req.body || {}, await staff([]), req.user.name, new Date(now()).toISOString());
        if (typeof d === "string") throw new Stop(400, d);
        if (off === false) {
          const e = await bin.payEntry(id, start, db);
          if (e) {
            await bin.restore(req, db, e);
            return payView(start, db);
          }
        }
        if (off === true) {
          const { view: v } = await payView(start, db), r = v.rows.find((x) => x.id === id);
          if (!r) return payView(start, db);
          const { off: _, ...row } = was && was.rows && was.rows[id] || {};
          await bin.keep(req, db, { kind: "payroll", ref: id, extra: { start, row }, show: { name: r.name, start, end: v.end, minutes: r.total, notes: r.notes } });
        }
        await paySave(start, d, db);
        await audit(req, req.body.off === true ? "removed a name from payroll" : req.body.off === false ? "put a name back on payroll" : req.body.seen ? "settled a payroll change" : req.body.notes !== void 0 ? "changed payroll notes" : "corrected payroll hours", start, db);
        return payView(start, db);
      }));
      api.post("/office/payroll/:start/finish", admin, payTx(async (req, db, start) => {
        const { view: v, seen } = await payView(start, db);
        if (!v.over) throw new Stop(400, "This pay period has not ended yet");
        if (v.total !== req.body.total) throw new Stop(409, "The hours changed while you were looking. Check them again, then finish.");
        const at2 = new Date(now());
        await q("insert into payroll_history values($1,$2,$3,$4)", [start, vault.seal({ ...v, seen, by: req.user.name, at: at2.toISOString() }, "pay:" + start), req.user.id, at2], db);
        await q("delete from payroll_open where start=$1", [start], db);
        await audit(req, "finished payroll", start, db);
        return payView(null, db);
      }));
      api.get("/office/backups", admin, async (req, res) => res.json({ now: Date.now(), ...await backups.status(pool2) }));
      api.post("/office/backups", manager, async (req, res) => {
        const kind = req.body.kind;
        if (!["manual", "restore-test"].includes(kind)) throw new Stop(400, "Choose a backup or a recovery test");
        await tx(async (db) => {
          await q("select pg_advisory_xact_lock(7003)", [], db);
          if ((await q(`select 1 from backup_runs where status in('requested','running') limit 1`, [], db)).length) throw new Stop(409, "A backup or recovery test is already in progress");
          if (!(await q(`select 1 from backup_state where seen_at>now()-interval '15 minutes'`, [], db)).length) throw new Stop(409, "The backup service is not running, so nothing can be started");
          await q(`insert into backup_runs(kind,status) values($1,'requested')`, [kind], db);
          await audit(req, kind === "manual" ? "asked for a backup" : "asked for a recovery test", null, db);
        });
        if (H) H.after(H.tick({ mail: both, tidy }));
        res.json({ now: Date.now(), ...await backups.status(pool2) });
      });
      api.put("/office/prefs", manager, async (req, res) => {
        const b = req.body, copyTo = String(b.copyTo || "").trim().toLowerCase();
        if (copyTo && cfg.noCopy) throw new Stop(400, "Copies are turned off, because a regular Gmail account has no HIPAA agreement");
        if (copyTo && (!cfg.recoveryEmails.includes(copyTo) || copyTo === cfg.officeEmail)) throw new Stop(400, "Choose one of the approved office email addresses");
        await q("insert into office_prefs values(1,$1) on conflict(id) do update set value=excluded.value", [JSON.stringify({ copyTo, urgent: b.urgent === true, alerts: b.alerts === true })]);
        await audit(req, "changed email preferences");
        res.json(await everything());
      });
      api.put("/office/profile", admin, async (req, res) => {
        const name = text(req.body.name, 80, "Name"), to = email(req.body.email);
        await q("update admins set name=$2, email=$3 where id=$1", [req.user.id, name, to]);
        await audit(req, "updated profile");
        Object.assign(req.user, { name, email: to });
        res.json(await settings(req));
      });
      const settings = async (req) => ({
        user: me(req.user).user,
        email: { office: cfg.officeEmail, recovery: cfg.recoveryEmails, mode: cfg.emailMode, confirms: !!cfg.reportKey },
        admins: req.user.manager ? await q('select id::text, name, username, email, manager, active, must_change "mustChange", totp_on "twoStep" from admins order by active desc, lower(name)') : null,
        log: await q("select l.at, l.action, l.target, u.name from audit l left join admins u on u.id=l.admin_id order by l.id desc limit 200")
      });
      api.get("/office/settings", admin, async (req, res) => res.json(await settings(req)));
      const email = (v) => {
        v = String(v || "").trim().toLowerCase();
        if (!cfg.recoveryEmails.includes(v)) throw new Stop(400, "Choose one of the approved office email addresses");
        return v;
      };
      api.post("/office/admins", manager, async (req, res) => {
        const b = req.body, name = text(b.name, 80, "Name"), username = text(b.username, 60, "Username").toLowerCase(), pw = await sec.hashPassword(goodPassword(b.password));
        if (!USERNAME.test(username)) throw new Stop(400, "User IDs use letters, numbers, dots and dashes");
        const [u] = await q("insert into admins(name,username,email,pw,manager) values($1,$2,$3,$4,$5) on conflict do nothing returning id", [name, username, email(b.email), pw, !!b.manager]);
        if (!u) throw new Stop(409, "That user ID is taken");
        await audit(req, "added administrator", username);
        res.json(await settings(req));
      });
      api.put("/office/admins/:id", manager, async (req, res) => {
        const b = req.body, id = /^\d+$/.test(req.params.id) ? req.params.id : "0", pw = b.password ? await sec.hashPassword(goodPassword(b.password)) : null, on = b.active !== false;
        if (id === String(req.user.id)) throw new Stop(400, "Ask another lead administrator to change your own account");
        const [u] = await q(`update admins set active=$2, manager=$3, pw=coalesce($4,pw), must_change=must_change or $4 is not null, totp_on=totp_on and $4 is null, totp=case when $4 is null then totp end, fails=0, locked_until=null where id=$1 returning username`, [id, on, !!b.manager, pw]);
        if (!u) throw new Stop(404, "Administrator not found");
        if (pw || !on) await q("delete from sessions where admin_id=$1", [id]);
        await audit(req, "updated administrator", u.username);
        res.json(await settings(req));
      });
      api.post("/office/2step/start", admin, async (req, res) => {
        if (req.user.totp_on) throw new Stop(409, "Two-step sign-in is already on");
        const k = sec.newTotp();
        await q("update admins set totp=$2, totp_step=0 where id=$1", [req.user.id, vault.seal(k, "totp:" + req.user.id)]);
        res.json({ key: k, qr: await QR.toDataURL(`otpauth://totp/Hayer%20Office:${encodeURIComponent(req.user.username)}?secret=${k}&issuer=Hayer%20Office`) });
      });
      api.post("/office/2step/confirm", admin, limit("code", 30), async (req, res) => {
        const [u] = await q("select totp from admins where id=$1 and not totp_on", [req.user.id]), step = u && u.totp && sec.checkTotp(vault.open(u.totp, "totp:" + req.user.id), String(req.body.code || "").replace(/\s/g, ""), 0, Date.now());
        if (!step) throw new Stop(400, "That code is not right. Try the newest one.");
        await q("update admins set totp_on=true, totp_step=$2 where id=$1", [req.user.id, step]);
        await audit(req, "turned on two-step sign-in");
        req.user.totp_on = true;
        res.json(await settings(req));
      });
      const tidy = async () => {
        await site.tidy();
        await q("delete from sheets where version=0 and key_expires<now()");
        if (H) await q("delete from rates where until<now()");
      };
      api.use((req, res, next) => next(new Stop(404, "Not found")));
      app2.use((e, req, res, next) => {
        const status = e.status || 500;
        if (status >= 500) log.error(e.code || "", e.message);
        if (res.headersSent) return next(e);
        res.status(status).json({ message: e instanceof Stop ? e.message : status === 413 ? "That is too large to save" : "Something went wrong. Please try again.", ...e.extra || {} });
      });
      return { app: app2, mail: both, tidy };
    };
  }
});

// ../server/src/backup-hosted.js
var require_backup_hosted = __commonJS({
  "../server/src/backup-hosted.js"(exports2, module2) {
    "use strict";
    var c = require("crypto");
    var zlib = require("zlib");
    var S = require_sheet();
    var sec = require_secure();
    var sha = (b) => c.createHash("sha256").update(b).digest("hex");
    var TABLES = ["admins", "folders", "spellings", "sheets", "submissions", "documents", "decisions", "outbox", "caregivers", "office_prefs", "payroll_open", "payroll_history", "audit", "bin", "bin_docs", "messages"];
    var COLS = { documents: "submission_id, sha256", bin_docs: "submission_id, bin_id, sha256" };
    var PDFS = ["documents", "bin_docs"];
    module2.exports = ({ pool: pool2, dataKey, store: store2, sql, where = "Your Supabase account", now = () => Date.now(), log = console }) => {
      const vault = sec.vault(dataKey), text = (e) => String(e && e.message || e).slice(0, 300), place = { id: "cloud", name: "Private file storage", where };
      const q = async (s, a, db) => (await (db || pool2).query(s, a)).rows, pack = (v, name) => vault.sealBytes(zlib.gzipSync(Buffer.from(JSON.stringify(v))), "backup:" + name), unpack = (b, name) => JSON.parse(zlib.gunzipSync(vault.openBytes(b, "backup:" + name)));
      const finish = async (id, status, message, info) => {
        await q("update backup_runs set status=$2, message=$3, info=$4, finished_at=now() where id=$1", [id, status, message, JSON.stringify(info)]);
        log.log("backup:", status, message);
        return { id, status, message, info };
      };
      const start = async (kind, id) => {
        id = id || (await q(`insert into backup_runs(kind,status) values($1,'running') returning id`, [kind]))[0].id;
        await q(`update backup_runs set status='running', started_at=now() where id=$1`, [id]);
        return id;
      };
      const list = async () => (await store2.list("db/")).sort();
      async function backup(kind, runId) {
        const id = await start(kind, runId), name = `db/${new Date(now()).toISOString().replace(/[:.]/g, "")}-${kind}.hbk`, info = { name, places: [{ ...place, ok: false }] };
        try {
          const db = await pool2.connect(), rows = {};
          let docs;
          try {
            await db.query("begin isolation level repeatable read read only");
            for (const t of TABLES) rows[t] = (await q(`select to_jsonb(x) j from (select ${COLS[t] || "*"} from ${t}) x`, [], db)).map((r) => r.j);
            await db.query("commit");
          } catch (e) {
            await db.query("rollback");
            throw e;
          } finally {
            db.release();
          }
          docs = PDFS.flatMap((t) => rows[t].map((d) => ({ ...d, t })));
          const have = new Set(await store2.list("files/"));
          let added = 0;
          for (const d of docs) {
            const f = `files/${d.submission_id}.hbk`;
            if (have.has(f)) continue;
            const [{ pdf }] = await q("select pdf from documents where submission_id=$1 union all select pdf from bin_docs where submission_id=$1", [d.submission_id]);
            if (sha(vault.openBytes(pdf, "pdf:" + d.submission_id)) !== d.sha256) throw new Error("A PDF in the database is damaged");
            await store2.put(f, pdf);
            if (!Buffer.from(await store2.get(f)).equals(pdf)) throw new Error("A stored PDF did not read back correctly");
            added++;
          }
          const body = pack({ v: 1, at: new Date(now()).toISOString(), rows }, name);
          await store2.put(name, body);
          const back = unpack(Buffer.from(await store2.get(name)), name);
          for (const t of TABLES) if (sha(JSON.stringify(back.rows[t])) !== sha(JSON.stringify(rows[t]))) throw new Error("The stored copy is different from the original");
          info.places[0].ok = true;
          Object.assign(info, { bytes: body.length, files: docs.length, added, records: rows.submissions.length });
          const old = (await list()).slice(0, -35);
          for (const n of old) await store2.del(n);
          return await finish(id, "success", "", info);
        } catch (e) {
          return finish(id, "failed", text(e), info);
        }
      }
      async function restore(schema, want, db, limit = Infinity) {
        if (!/^[a-z_]{3,40}$/.test(schema)) throw new Error("Unsafe name");
        const l = await list(), name = want || l.pop();
        if (!name) throw new Error("There is no backup to restore yet");
        const { rows, at } = unpack(Buffer.from(await store2.get(name)), name), out = { name, at, records: 0, files: 0 }, pdf = /* @__PURE__ */ new Map();
        await db.query(`create schema ${schema}; set local search_path=${schema}; ${sql}`);
        for (const t of TABLES) rows[t] = rows[t] || [];
        for (const d of PDFS.flatMap((t) => rows[t])) {
          const b = Buffer.from(await store2.get(`files/${d.submission_id}.hbk`));
          if (out.files < limit) {
            if (sha(vault.openBytes(b, "pdf:" + d.submission_id)) !== d.sha256) throw new Error("A stored PDF does not match its fingerprint");
            out.files++;
          }
          pdf.set(d.submission_id, b);
        }
        for (const t of TABLES) {
          const r = PDFS.includes(t) ? rows[t].map((d) => ({ ...d, pdf: "\\x" + pdf.get(d.submission_id).toString("hex") })) : t === "folders" ? rows[t].map((f) => ({ ...f, parent: null })) : rows[t];
          for (let i = 0; i < r.length; i += 200) await db.query(`insert into ${t} select * from jsonb_populate_recordset(null::${schema}.${t}, $1::jsonb) on conflict do nothing`, [JSON.stringify(r.slice(i, i + 200))]);
          if (t === "folders") {
            for (const f of rows[t]) if (f.parent) await db.query("update folders set parent=$2 where id=$1", [f.id, f.parent]);
          }
          const [{ n }] = await q(`select count(*)::int n from ${t}`, [], db);
          if (n !== rows[t].length) throw new Error(`Row counts differ after restoring: ${t}`);
        }
        for (const t of ["admins", "outbox", "audit"]) await db.query(`select setval(pg_get_serial_sequence('${schema}.${t}','id'), greatest((select max(id) from ${t}),1))`);
        for (const x of await q("select id, record, summary from submissions", [], db)) {
          vault.open(x.record, x.id);
          vault.open(x.summary, "sum:" + x.id);
          out.records++;
        }
        return out;
      }
      async function test(runId) {
        const id = await start("restore-test", runId), db = await pool2.connect();
        try {
          await db.query("begin");
          const r = await restore("hts_recovery_test", null, db);
          await db.query("rollback");
          return await finish(id, "success", "", r);
        } catch (e) {
          await db.query("rollback");
          return finish(id, "failed", text(e), {});
        } finally {
          db.release();
        }
      }
      const slot = (back) => {
        const d = S.local(now()).date;
        for (let n = 0; ; n++) {
          const t = S.moment(S.addDays(d, back ? -n : n), "02:30");
          if (back ? t <= now() : t > now()) return t;
        }
      };
      async function tick() {
        const db = await pool2.connect();
        try {
          if (!(await q("select pg_try_advisory_lock(7004) ok", [], db))[0].ok) return;
          try {
            await q("insert into backup_state values(1,now(),$1,$2) on conflict(id) do update set seen_at=now(), next_at=excluded.next_at, places=excluded.places", [new Date(slot(false)), JSON.stringify([place])]);
            await q(`update backup_runs set status='failed', finished_at=now(), message='It was stopped before it finished' where status='running'`);
            const [ask2] = await q(`select id, kind from backup_runs where status='requested' order by id limit 1`);
            if (ask2) return await (ask2.kind === "restore-test" ? test(ask2.id) : backup(ask2.kind, ask2.id));
            const since = new Date(slot(true)), tries = await q(`select status, finished_at from backup_runs where kind='daily' and started_at>=$1 order by id desc`, [since]);
            if (!tries.some((x) => x.status === "success") && tries.length < 4 && (!tries.length || now() - +tries[0].finished_at > 36e5)) return await backup("daily");
            const sunday = S.moment(S.weekOf(S.local(+since).date), "02:30");
            if (!(await q(`select 1 from backup_runs where kind='restore-test' and started_at>=$1`, [new Date(sunday)])).length) return await test();
          } finally {
            await db.query("select pg_advisory_unlock(7004)");
          }
        } finally {
          db.release();
        }
      }
      return { backup, restore, test, tick, list, TABLES };
    };
  }
});

// ../server/src/migrate.js
var require_migrate = __commonJS({
  "../server/src/migrate.js"(exports2, module2) {
    "use strict";
    var SQL = `
create table if not exists admins(
  id bigserial primary key, name text not null, username text not null unique, email text not null, pw text not null, manager boolean not null default false,
  must_change boolean not null default true, active boolean not null default true, totp bytea, totp_on boolean not null default false, totp_step bigint not null default 0,
  fails int not null default 0, locked_until timestamptz, created_at timestamptz not null default now());
create table if not exists sessions(hash text primary key, admin_id bigint not null references admins on delete cascade, seen timestamptz not null, expires timestamptz not null);
create table if not exists resets(hash text primary key, admin_id bigint not null references admins on delete cascade, expires timestamptz not null);
-- Folders. client: one client's timesheets. custom: made by the office. unknown: timesheets whose client could not be identified.
create table if not exists folders(id uuid primary key, kind text not null check(kind in('client','custom','unknown')), name bytea, parent uuid references folders, created_at timestamptz not null default now());
insert into folders(id, kind) values('00000000-0000-4000-8000-000000000001', 'unknown') on conflict do nothing;
-- Every spelling the office has accepted for a client (keyed hash, not readable), and the folder it belongs to.
create table if not exists spellings(name_key text primary key, folder_id uuid not null references folders on delete cascade);
create table if not exists sheets(
  id uuid primary key, key_hash text not null, key_expires timestamptz not null, type text not null check(type in('daily','weekly')),
  status text not null default 'draft' check(status in('draft','submitted','returned','approved')),
  data bytea not null, rev int not null default 1, version int not null default 0, caregiver_key text, start date,
  folder_id uuid references folders, why text, suggest uuid references folders on delete set null, updated_at timestamptz not null default now());
create index if not exists sheets_by_caregiver on sheets(caregiver_key, start);
create table if not exists submissions(
  id uuid primary key, sheet_id uuid not null references sheets, version int not null, no text not null unique, filed_in uuid not null,
  submitted_at timestamptz not null, start date not null, record bytea not null, summary bytea not null, unique(sheet_id, version));
create table if not exists documents(submission_id uuid primary key references submissions, pdf bytea not null, sha256 text not null);
create table if not exists decisions(
  submission_id uuid primary key references submissions, action text not null check(action in('approved','returned')), reason bytea, by_name text not null, by_id bigint not null references admins, at timestamptz not null);
create table if not exists outbox(
  id bigserial primary key, submission_id uuid not null references submissions, status text not null default 'pending' check(status in('pending','sent','failed')),
  attempts int not null default 0, next_at timestamptz not null default now(), sent_at timestamptz, last_error text);
-- Set only when the email service itself reports that the message reached the mailbox.
alter table outbox add column if not exists delivered_at timestamptz;
create index if not exists outbox_by_submission on outbox(submission_id, id desc);
-- Care requests and job applications from the website. Locked like every other record; removed 90 days after they were emailed.
create table if not exists messages(id uuid primary key, body bytea not null, status text not null default 'pending' check(status in('pending','sent')), attempts int not null default 0,
  next_at timestamptz not null default now(), created_at timestamptz not null default now(), sent_at timestamptz);
create index if not exists messages_waiting on messages(next_at) where status='pending';
create index if not exists outbox_waiting on outbox(next_at) where status='pending';
create index if not exists submissions_by_time on submissions(submitted_at desc);
create index if not exists sheets_by_folder on sheets(folder_id);
-- Office contact records for caregivers. They are linked to timesheets by a keyed hash of the name, and never change a timesheet.
create table if not exists caregivers(id uuid primary key, name_key text not null unique, info bytea not null, updated_at timestamptz not null default now());
-- Inactive clients and caregivers keep every record. Empty means active; otherwise the moment the office made them inactive.
alter table folders add column if not exists inactive_at timestamptz;
alter table caregivers add column if not exists inactive_at timestamptz;
create table if not exists office_prefs(id int primary key check(id=1), value jsonb not null);
-- Payroll. The open period keeps the office's own hours and notes. A finished payroll is one permanent record per pay period.
create table if not exists payroll_open(start date primary key, value bytea not null, updated_at timestamptz not null default now());
create table if not exists payroll_history(start date primary key, record bytea not null, finished_by bigint not null references admins, finished_at timestamptz not null);
-- Backups. The backup service writes these; the office page only reads them, or asks for one.
create table if not exists backup_runs(id bigserial primary key, kind text not null check(kind in('daily','manual','before-update','restore-test')), status text not null check(status in('requested','running','success','attention','failed')),
  started_at timestamptz not null default now(), finished_at timestamptz, message text not null default '', info jsonb not null default '{}');
create table if not exists backup_state(id int primary key check(id=1), seen_at timestamptz not null, next_at timestamptz not null, places jsonb not null);
-- The Recycle Bin. Deleted records wait here, complete and locked, until an administrator restores them or deletes them permanently.
create table if not exists bin(id uuid primary key, kind text not null check(kind in('timesheet','client','folder','caregiver','payroll')), ref uuid not null, by_id bigint not null, by_name text not null, at timestamptz not null, info bytea not null, data bytea not null);
create table if not exists bin_docs(submission_id uuid primary key, bin_id uuid not null references bin on delete cascade, pdf bytea not null, sha256 text not null);
create index if not exists bin_docs_by_bin on bin_docs(bin_id);
create table if not exists audit(id bigserial primary key, at timestamptz not null default now(), admin_id bigint, action text not null, target text, ip text);
-- Records never change. Only the Recycle Bin can take one away, and it switches this on for that one step. Payroll history and the activity log can never be deleted.
create or replace function never_change() returns trigger language plpgsql as $$ begin
  if tg_op='DELETE' and tg_table_name in('submissions','documents','decisions','bin','bin_docs') and coalesce(current_setting('hts.delete', true),'')='on' then return old; end if; raise exception '% records are permanent', tg_table_name; end $$;
create or replace trigger keep_submissions before update or delete on submissions for each row execute function never_change();
create or replace trigger keep_documents before update or delete on documents for each row execute function never_change();
create or replace trigger keep_decisions before update or delete on decisions for each row execute function never_change();
create or replace trigger keep_bin before update or delete on bin for each row execute function never_change();
create or replace trigger keep_bin_docs before update or delete on bin_docs for each row execute function never_change();
create or replace trigger keep_payroll before update or delete on payroll_history for each row execute function never_change();
create or replace trigger keep_audit before update or delete on audit for each row execute function never_change();
`;
    module2.exports = (pool2) => pool2.query(SQL);
    module2.exports.SQL = SQL;
    if (require.main === module2) {
      const pool2 = new (require("pg")).Pool({ connectionString: process.env.DATABASE_URL });
      module2.exports(pool2).then(() => {
        console.log("Database is ready.");
        return pool2.end();
      }).catch((e) => {
        console.error(e.message);
        process.exit(1);
      });
    }
  }
});

// ../server/src/cloud.js
var require_cloud = __commonJS({
  "../server/src/cloud.js"(exports2, module2) {
    "use strict";
    var nodemailer = require("nodemailer");
    var c = require("crypto");
    var make = require_app();
    var makeBackup = require_backup_hosted();
    var { SQL } = require_migrate();
    var FILES = { body: ["fonts/Inter_400Regular.ttf", "a414b48aa577ef2c62ebb135341ddeef33ee26a4f5dc9f787f93c1aab08ebb50"], bold: ["fonts/Inter_700Bold.ttf", "fbe825cbfc749317f57a1433d3905aa9d3f388732fd29b8e8a36f34845e3bc3e"], script: ["fonts/Whisper_400Regular.ttf", "f1f415a0de888897ab638fe6a0547406ecc469901d26afd06af619ddb4c623ec"], logo: ["logo.png", "40917337c2c2f17d4625737e4a479bf0d980c02412ca85b33de0c95ece8eaa8c"] };
    module2.exports = ({ pool: pool2, conf: conf2, store: store2, base, after: after2, ip: ip2, smtpUser, smtpPass, transport, log = console }) => {
      const one = async ([file, want]) => {
        const good = (b2) => c.createHash("sha256").update(b2).digest("hex") === want;
        try {
          const b2 = Buffer.from(await store2.get("assets/" + file));
          if (good(b2)) return b2;
        } catch {
        }
        const r = await fetch(`${conf2.assets_url}/${file}`), b = Buffer.from(await r.arrayBuffer());
        if (!r.ok || !good(b)) throw new Error("A PDF font could not be loaded");
        await store2.put("assets/" + file, b).catch(() => {
        });
        return b;
      };
      const assets = async () => Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await one(f)])));
      const post = transport || (smtpUser && smtpPass ? nodemailer.createTransport({ host: conf2.smtp_host || "smtp.gmail.com", port: 465, secure: true, connectionTimeout: 1e4, greetingTimeout: 1e4, socketTimeout: 3e4, auth: { user: smtpUser, pass: smtpPass } }) : null);
      const none = { sendMail: async () => {
        throw Object.assign(new Error("no email account"), { code: "EMAIL_NOT_SET_UP" });
      } }, backup = makeBackup({ pool: pool2, dataKey: conf2.data_key, store: store2, sql: SQL, log, ...conf2.place ? { where: conf2.place } : {} });
      const tick = async ({ mail, tidy }) => {
        for (const f of [() => mail.run(), tidy, () => backup.tick()]) try {
          await f();
        } catch (e) {
          log.error("scheduled work:", e.code || e.message);
        }
      };
      return { backup, ...make({ pool: pool2, log, transport: post || none, cfg: {
        dataKey: conf2.data_key,
        publicUrl: conf2.public_url,
        officeEmail: conf2.office_email,
        recoveryEmails: conf2.recovery_emails.split(","),
        mailFrom: `Hayer Home Healthcare Timesheets <${smtpUser || conf2.office_email}>`,
        emailMode: conf2.email_mode,
        noMail: !post,
        noCopy: conf2.no_copy === "1",
        hosted: { base, origins: conf2.origins.split(","), assets, after: after2, ip: ip2, tickKey: conf2.tick_key, tick }
      } }) };
    };
  }
});

// ../google-cloud/entry.js
var http = require("http");
var fs = require("fs");
var path = require("path");
var { AsyncLocalStorage } = require("async_hooks");
var { Pool } = require("pg");
var cloud = require_cloud();
var env = process.env;
for (const k of ["DB_HOST", "DB_PASS", "DATA_KEY", "TICK_KEY", "SMTP_USER", "SMTP_PASS", "BUCKET", "PUBLIC_URL", "OFFICE_EMAIL", "RECOVERY_EMAILS", "ORIGINS"]) if (!env[k]) {
  console.error(`Missing setting: ${k}`);
  process.exit(1);
}
var pool = new Pool({ host: env.DB_HOST, port: +env.DB_PORT || 5432, user: "hts", database: env.DB_NAME || "hts", password: env.DB_PASS, max: 5, idleTimeoutMillis: 3e4, connectionTimeoutMillis: 15e3, options: "-c search_path=hts" });
pool.on("error", (e) => console.error("database:", e.message));
var GCS = env.GCS_URL || "https://storage.googleapis.com";
var META = env.META_URL || "http://metadata.google.internal";
var tok = { until: 0 };
var auth = async () => {
  if (Date.now() > tok.until) {
    const r = await fetch(`${META}/computeMetadata/v1/instance/service-accounts/default/token`, { headers: { "Metadata-Flavor": "Google" } });
    if (!r.ok) throw new Error("File storage could not sign in");
    const j = await r.json();
    tok = { t: j.access_token, until: Date.now() + (j.expires_in - 120) * 1e3 };
  }
  return { Authorization: "Bearer " + tok.t };
};
var ask = async (what, url, o = {}) => {
  const r = await fetch(GCS + url, { ...o, headers: { ...o.headers || {}, ...await auth() } });
  if (!r.ok) {
    await r.text();
    throw new Error(`File storage could not ${what} (${r.status})`);
  }
  return r;
};
var B = `/storage/v1/b/${env.BUCKET}/o`;
var n1 = encodeURIComponent;
var store = {
  get: async (n) => n.startsWith("assets/") ? fs.promises.readFile(path.join(__dirname, "assets", path.basename(n))) : (await ask("open a file", `${B}/${n1(n)}?alt=media`)).arrayBuffer(),
  put: async (n, b) => {
    if (!n.startsWith("assets/")) await (await ask("save a file", `/upload${B}?uploadType=media&name=${n1(n)}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: b })).text();
  },
  del: async (n) => {
    await (await ask("tidy an old file", `${B}/${n1(n)}`, { method: "DELETE" })).text();
  },
  list: async (p) => {
    const out = [];
    let t = "";
    do {
      const j = await (await ask("list files", `${B}?prefix=${n1(p)}&fields=items(name),nextPageToken${t ? "&pageToken=" + n1(t) : ""}`)).json();
      out.push(...(j.items || []).map((x) => x.name));
      t = j.nextPageToken;
    } while (t);
    return out;
  }
};
var als = new AsyncLocalStorage();
var wait = (ms) => new Promise((r) => setTimeout(r, ms));
var after = (p) => {
  const jobs = als.getStore();
  if (jobs) jobs.push(p);
  return p;
};
var HOLD = { "/timesheets/hooks/tick": 285e3, "/timesheets/api/office/backups": 24e4 };
var SAME = +env.SAME_MS || 6e3;
var conf = { data_key: env.DATA_KEY, tick_key: env.TICK_KEY, public_url: env.PUBLIC_URL, office_email: env.OFFICE_EMAIL, recovery_emails: env.RECOVERY_EMAILS, email_mode: "full", origins: env.ORIGINS, assets_url: env.PUBLIC_URL, smtp_host: env.SMTP_HOST, no_copy: "1", place: "Your Google Cloud account" };
var ip = (req) => String(req.headers["x-forwarded-for"] || "").split(",").pop().trim() || "unknown";
var { app } = cloud({ pool, conf, store, base: "/timesheets", after, ip, smtpUser: env.SMTP_USER, smtpPass: env.SMTP_PASS });
var server = http.createServer((req, res) => {
  const jobs = [], p = req.url.split("?")[0], cap = req.method === "POST" && HOLD[p], same = req.method === "POST" && p === "/timesheets/api/forgot", t0 = Date.now();
  if (cap || same) {
    const end = res.end;
    res.end = function(...a) {
      setImmediate(async () => {
        if (same) await wait(Math.max(0, SAME - (Date.now() - t0)));
        else if (jobs.length) await Promise.race([Promise.allSettled(jobs), wait(cap)]);
        end.apply(res, a);
      });
      return res;
    };
  }
  als.run(jobs, () => app(req, res));
});
(async () => {
  const db = await pool.connect();
  try {
    await db.query("select pg_advisory_lock(7001)");
    await db.query(fs.readFileSync(path.join(__dirname, "tables.sql"), "utf8"));
    await db.query("set search_path=hts");
    if (env.FIRST_ADMIN) await db.query(`insert into admins(name,username,email,pw,manager,must_change) select 'Hayer HHC Administrator',$1,$2,'00:00',true,false where not exists(select 1 from admins)`, [env.FIRST_ADMIN, env.RECOVERY_EMAILS.split(",")[0]]);
  } finally {
    await db.query("select pg_advisory_unlock(7001)").catch(() => {
    });
    db.release();
  }
  server.requestTimeout = 0;
  server.listen(+env.PORT || 8080, () => console.log("Hayer timesheets is running."));
})().catch((e) => {
  console.error("could not start:", e.message);
  process.exit(1);
});
process.on("SIGTERM", () => server.close(() => pool.end().then(() => process.exit(0))));
