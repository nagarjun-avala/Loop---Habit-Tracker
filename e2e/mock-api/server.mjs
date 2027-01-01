// A stand-in for the Loop API, used by the browser tests (npm run test:e2e).
// It is stateful (sign-in sessions, habits, check-ins, schedules, past days) and mirrors the real server's rules
// (loop-server/src/lib/schedule.ts) closely enough to exercise the whole UI without a database.
// Test controls live under /__test/*.
import http from "node:http";
import { randomBytes } from "node:crypto";
import * as periodRules from "./period.mjs";

const PORT = Number(process.env.MOCK_API_PORT ?? 4000);
/** "Today" is fixed so tests are repeatable. 2026-11-22 is a Sunday, so a weekdays-only habit is on a rest day. */
export const TODAY = process.env.E2E_TODAY ?? "2026-11-22";
const WEEK_STARTS_ON = 1;
const GOOD_TOKEN = "good-token-0123456789abcdef"; // any email link with this token works; anything else is "expired"

// ---------- dates and schedule rules (mirror loop-server/src/lib) ----------
const parts = (d) => d.split("-").map(Number);
const addDays = (d, n) => { const [y, m, dd] = parts(d); return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10); };
const weekday = (d) => { const [y, m, dd] = parts(d); return new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); };
const startOfWeek = (d) => addDays(d, -((weekday(d) - WEEK_STARTS_ON + 7) % 7));
const countIn = (set, from, to) => { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (set.has(d)) n++; return n; };
const daysLeft = (d) => 7 - ((weekday(d) - WEEK_STARTS_ON + 7) % 7);
const LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// repeat rules (mirror loop-server/src/lib/repeat.ts; simple day-by-day walks are fine for tests)
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
function monthDays(r, y, m) {
  const on = r.monthly ?? { kind: "days", days: [parts(r.start)[2]] }, n = dim(y, m);
  if (on.kind === "last") return [n];
  if (on.kind === "days") return on.days.map((d) => Math.min(d, n));
  const first = 1 + ((on.weekday - weekday(`${y}-${String(m).padStart(2, "0")}-01`) + 7) % 7);
  if (on.nth === -1) { let d = first; while (d + 7 <= n) d += 7; return [d]; }
  const d = first + (on.nth - 1) * 7; return d <= n ? [d] : [];
}
function occursOn(r, d) {
  if (d < r.start) return false;
  const [y, m, dd] = parts(d), [sy, sm, sd] = parts(r.start);
  if (r.unit === "day") return daysBetween(r.start, d) % r.every === 0;
  if (r.unit === "week") return (r.weekdays ?? [weekday(r.start)]).includes(weekday(d)) && (daysBetween(startOfWeek(r.start), startOfWeek(d)) / 7) % r.every === 0;
  if (r.unit === "month") return ((y * 12 + m) - (sy * 12 + sm)) % r.every === 0 && monthDays(r, y, m).includes(dd);
  return (y - sy) % r.every === 0 && m === sm && dd === Math.min(sd, dim(y, m));
}
const nextOn = (r, from) => { for (let d = from < r.start ? r.start : from, i = 0; i < 40000; i++, d = addDays(d, 1)) if (occursOn(r, d)) return d; return null; };
const prevOn = (r, before) => { for (let d = addDays(before, -1); d >= r.start; d = addDays(d, -1)) if (occursOn(r, d)) return d; return null; };
const UNIT = { day: "day", week: "week", month: "month", year: "year" };
const ORD = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function describeRule(r) {
  const every = (u) => (r.every === 1 ? `Every ${u}` : `Every ${r.every} ${u}s`);
  if (r.unit === "day") return every("day");
  if (r.unit === "week") { const ds = [...(r.weekdays ?? [weekday(r.start)])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); if (r.every === 1 && ds.join() === "1,2,3,4,5") return "Every weekday"; return `${every("week")} on ${ds.map((d) => LABELS[d]).join(", ")}`; }
  if (r.unit === "month") { const on = r.monthly ?? { kind: "days", days: [parts(r.start)[2]] }; const w = on.kind === "last" ? "the last day" : on.kind === "weekday" ? `the ${on.nth === -1 ? "last" : ["", "first", "second", "third", "fourth"][on.nth]} ${LONG_DAYS[on.weekday]}` : `the ${on.days.map(ORD).join(" and ")}`; return `${every("month")} on ${w}`; }
  const [, m, d] = parts(r.start); return `${every("year")} on ${d} ${MONTHS[m - 1]}`;
}
const addUnits = (d, n, unit) => { if (unit === "day") return addDays(d, n); if (unit === "week") return addDays(d, n * 7); const [y, m, dd] = parts(d); const i = y * 12 + (m - 1) + (unit === "month" ? n : n * 12); const ny = Math.floor(i / 12), nm = (i % 12) + 1; return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(dd, dim(ny, nm))).padStart(2, "0")}`; };
const describeTaskRepeat = (rep) => (rep.fromDone ? (rep.rule.every === 1 ? `Every ${rep.rule.unit} after done` : `Every ${rep.rule.every} ${UNIT[rep.rule.unit]}s after done`) : describeRule(rep.rule));

// skipped days (sk): not expected, never a miss, never break a streak; each one lowers an "N a week" target by one
const NONE = new Set();
const weekTarget = (s, sk, ws) => Math.max(0, s.times - countIn(sk, ws, addDays(ws, 6)));
function dueOn(s, d, set, sk = NONE) {
  if (sk.has(d)) return false;
  if (s.type === "daily") return true;
  if (s.type === "days") return s.days.includes(weekday(d));
  if (s.type === "custom") return occursOn(s.repeat, d);
  const need = weekTarget(s, sk, startOfWeek(d)) - countIn(set, startOfWeek(d), addDays(d, -1));
  return need > 0 && need >= daysLeft(d);
}
function streak(s, set, asOf, sk = NONE) {
  const walk = (d, prev) => { let n = 0; for (;; d = prev(d)) { if (set.has(d)) n++; else if (!sk.has(d)) return n; } };
  if (s.type === "daily") return walk(set.has(asOf) ? asOf : addDays(asOf, -1), (x) => addDays(x, -1));
  if (s.type === "days") {
    const on = (x) => s.days.includes(weekday(x));
    const before = (x) => { let y = addDays(x, -1); while (!on(y)) y = addDays(y, -1); return y; };
    return walk(on(asOf) && set.has(asOf) ? asOf : before(asOf), before);
  }
  if (s.type === "custom") {
    let n = 0;
    for (let d = occursOn(s.repeat, asOf) && set.has(asOf) ? asOf : prevOn(s.repeat, asOf); d; d = prevOn(s.repeat, d)) { if (set.has(d)) n++; else if (!sk.has(d)) return n; }
    return n;
  }
  const ws = startOfWeek(asOf), t = weekTarget(s, sk, ws), p = countIn(set, ws, asOf);
  let n = p >= t && (t > 0 || p > 0) ? 1 : 0;
  for (let w = addDays(ws, -7); ; w = addDays(w, -7)) {
    const tw = weekTarget(s, sk, w), dw = countIn(set, w, addDays(w, 6));
    if (tw === 0 && dw === 0) continue;
    if (dw >= tw) n++; else return n;
  }
}
function rate7(s, set, asOf, sk = NONE) {
  let counted = 0, done = 0;
  for (let i = 6; i >= 0; i--) { const d = addDays(asOf, -i), isDone = set.has(d); if (isDone || dueOn(s, d, set, sk)) { counted++; if (isDone) done++; } }
  return counted ? Math.round((done / counted) * 100) : null;
}


// ---------- habit history (mirrors loop-server/src/lib/history.ts) ----------
function dayStatus(h, d, sk) {
  if (d > TODAY) return "future";
  if (d < h.created) return "none";
  if (h.dates.has(d)) return "done";
  if (sk.has(d)) return "skipped";
  if (dueOn(h.schedule, d, h.dates, sk)) return d === TODAY ? "pending" : "missed";
  return "rest";
}
const tally = (st) => { const done = st.filter((x) => x === "done").length, expected = done + st.filter((x) => x === "missed").length; return { done, expected, rate: expected ? Math.round((done / expected) * 100) : null }; };
function streakRuns(h, sk) {
  const unit = h.schedule.type === "weekly" ? "week" : "day";
  let best = null, run = 0, from = "";
  const extend = (a, b) => { if (run === 0) from = a; run++; if (!best || run >= best.length) best = { length: run, unit, from, to: b }; };
  let first = h.created; for (const d of h.dates) if (d < first) first = d;
  if (h.schedule.type === "weekly") {
    for (let ws = startOfWeek(first); ws <= startOfWeek(TODAY); ws = addDays(ws, 7)) {
      const ds = []; for (let i = 0; i < 7; i++) { const d = addDays(ws, i); if (d <= TODAY && h.dates.has(d)) ds.push(d); }
      const t = weekTarget(h.schedule, sk, ws);
      if (t === 0 && ds.length === 0) continue;
      if (ds.length >= t) extend(ds[0] ?? ws, ds.at(-1) ?? ws); else if (ws !== startOfWeek(TODAY)) run = 0;
    }
  } else {
    for (let d = first; d <= TODAY; d = addDays(d, 1)) {
      if (h.schedule.type === "days" && !h.schedule.days.includes(weekday(d))) continue;
      if (h.schedule.type === "custom" && !occursOn(h.schedule.repeat, d)) continue;
      if (h.dates.has(d)) extend(d, d); else if (!sk.has(d) && d !== TODAY) run = 0;
    }
  }
  return { best, current: run };
}
function history(h, year) {
  const sk = skipsOf(h), paused = pausedOf(h), goal = h.goal;
  const amountOn = (d, st) => Math.max(h.amounts?.get(d) ?? 0, st === "done" ? goal.target : 0);
  const days = [];
  for (let d = `${year}-01-01`; d <= `${year}-12-31`; d = addDays(d, 1)) { const status = dayStatus(h, d, sk); days.push({ date: d, status, ...(status === "skipped" && paused.has(d) ? { onBreak: true } : {}), ...(goal ? { amount: amountOn(d, status) } : {}) }); }
  const sum = (l) => l.reduce((n, d) => n + (d.amount ?? 0), 0);
  const months = Array.from({ length: 12 }, (_, i) => { const month = `${year}-${String(i + 1).padStart(2, "0")}`, l = days.filter((d) => d.date.startsWith(month)); return { month, ...tally(l.map((d) => d.status)), ...(goal ? { amount: sum(l) } : {}) }; });
  const all = []; for (let d = h.created; d <= TODAY; d = addDays(d, 1)) all.push(dayStatus(h, d, sk));
  const runs = streakRuns(h, sk);
  let first = h.created; for (const d of h.dates) if (d < first) first = d;
  return { habit: dto(h), year, firstYear: Number(first.slice(0, 4)), today: TODAY, startDate: h.created, days, months,
    yearTotal: { ...tally(days.map((d) => d.status)), ...(goal ? { amount: sum(days) } : {}) },
    allTime: { ...tally(all), checkIns: [...h.dates].filter((d) => d <= TODAY).length, bestStreak: runs.best, currentStreak: runs.current, streakUnit: h.schedule.type === "weekly" ? "week" : "day" } };
}

// ---------- state ----------
const run = (end, n) => Array.from({ length: n }, (_, i) => addDays(end, -i));
function fresh() {
  const habit = (id, name, group, time, schedule, dates) => ({ id, name, group, time, schedule, created: "2026-01-01", dates: new Set(dates) });
  const demoHabits = [
      habit("h1", "Wake up at 6:30", "Morning", "06:30", { type: "daily" }, run(TODAY, 22)),
      habit("h2", "Drink 2 glasses of water", "Morning", "07:00", { type: "daily" }, run(TODAY, 15)),
      habit("h3", "20-minute workout", "Morning", "07:30", { type: "weekly", times: 3 }, [addDays(TODAY, -5), TODAY]),
      habit("h4", "Meditate for 10 minutes", "Morning", "08:00", { type: "daily" }, run(TODAY, 7)),
      habit("h5", "Read 20 pages", "Afternoon", "13:00", { type: "daily" }, run(TODAY, 33)),
      habit("h6", "Two-hour deep work block", "Afternoon", "15:00", { type: "days", days: [1, 2, 3, 4, 5] }, [-6, -5, -4, -3, -2].map((n) => addDays(TODAY, n))),
      habit("h7", "Write a journal entry", "Evening", "21:00", { type: "daily" }, run(addDays(TODAY, -1), 12)),
      habit("h8", "No screens after 10 PM", "Evening", "22:00", { type: "daily" }, run(addDays(TODAY, -1), 3)),
    ];
  const state = {
    users: new Map([["demo@loop.local", { id: "u1", email: "demo@loop.local", password: "password123", name: null, emailVerified: true, pendingEmail: null, timezone: "Asia/Kolkata", locale: "en", weekStartsOn: WEEK_STARTS_ON, reminderEnabled: true, reminderTime: "20:00" }]]),
    sessions: new Map(),
    nextId: 100,
    blockCookie: false, // simulate a browser that refuses the sign-in cookie
    failNext: [], // [{ method, match, status }]: make the next matching request fail
  };
  state.users.get("demo@loop.local").habits = demoHabits; // each user owns their habits; a new account starts with none
  return state;
}
let S = fresh();

// ---------- helpers ----------
// timed habits by time, then Anytime habits (no time) in the order they were made
const byTime = (a, b) => (a.time && b.time ? a.time.localeCompare(b.time) : a.time ? -1 : b.time ? 1 : 0);
// like the real API: habits put in order first, by position; the rest by time
const byOrder = (a, b) => (a.position != null && b.position != null ? a.position - b.position : a.position != null ? -1 : b.position != null ? 1 : byTime(a, b));
/** The days breaks pause a habit: not the ones it keeps going in, and never a habit to break. */
function pausedOf(h) {
  const out = new Set();
  if (!isBreak(h)) for (const p of S.pauses ?? []) if (!p.keepGoing.includes(h.id)) for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.add(d);
  return out;
}
/** A habit's skipped days: its own, plus those of breaks. */
const skipsOf = (h) => new Set([...(h.skips ?? []), ...pausedOf(h)]);
/** Checks a break like the real API (loop-server/src/services/skips.ts) and returns the habits it keeps going. */
function pauseInput(user, { from, to, keepGoing = [] }, old) {
  if (!from || !to) throw bad("Use YYYY-MM-DD");
  if (to < from) throw bad("The last day must be on or after the first day");
  if (from !== old?.from && from < addDays(TODAY, -30)) throw bad("A break can start at most 30 days ago");
  if (addDays(from, 89) < to) throw bad("A break can last at most 90 days");
  const other = S.pauses.find((p) => p !== old && p.from <= to && p.to >= from);
  const short = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  if (other) throw new HttpError(409, "BREAK_OVERLAP", `This overlaps your break from ${short(other.from)} to ${short(other.to)}. Change that one instead.`);
  const pausable = user.habits.filter((h) => !isBreak(h)).map((h) => h.id), kept = pausable.filter((id) => keepGoing.includes(id));
  if (kept.length && kept.length === pausable.length) throw bad("Pick at least one habit to pause");
  return kept;
}
// habits to break (mirror loop-server/src/lib/break.ts): every day from cleanSince is clean (done) unless slipped
const isBreak = (h) => h.kind === "break";
const earliestCleanSince = (today) => `${Number(today.slice(0, 4)) - 5}${today.slice(4)}`;
function syncClean(h) {
  h.slips ??= new Set();
  for (const d of h.slips) if (d < h.cleanSince) h.slips.delete(d);
  h.created = h.cleanSince < h.createdOn ? h.cleanSince : h.createdOn;
  h.dates = new Set();
  for (let d = h.cleanSince; d <= TODAY; d = addDays(d, 1)) if (!h.slips.has(d)) h.dates.add(d);
}
function cleanSinceFrom(v) {
  const d = v ?? TODAY;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw bad("Clean since must be a date");
  if (d > TODAY) throw bad("Clean since can't be in the future");
  if (d < earliestCleanSince(TODAY)) throw bad("Clean since can go back at most 5 years");
  return d;
}
function assertBreakFields(b) {
  if (b.time) throw bad("A habit to break has no time");
  if (b.group !== undefined && b.group !== "Anytime") throw bad("A habit to break has no time of day");
  if (b.schedule && b.schedule.type !== "daily") throw bad("A habit to break counts every day");
  if (b.goal) throw bad("A habit to break has no count goal");
  if (b.reminders?.length) throw bad("A habit to break has no reminders");
}
const assertBuild = (h) => { if (isBreak(h)) throw bad("This is a habit to break: log a slip instead"); };
// Timers, like the real API: nothing ticks, how far one is comes from the clock. POST /__test/advance { seconds } moves that clock on.
let skewMs = 0;
const nowMs = () => Date.now() + skewMs;
const timerSeconds = (t) => (t.since === null ? t.seconds : Math.min(t.target, t.seconds + Math.max(0, Math.floor((nowMs() - t.since) / 1000))));
function settleTimer(h) {
  const t = h.timer;
  if (!t) return;
  const seconds = timerSeconds(t), minutes = Math.floor(seconds / 60);
  if (t.since !== null && seconds >= t.target) Object.assign(t, { seconds, since: null });
  if (minutes < 1) return;
  (h.amounts ??= new Map()).set(t.date, Math.max(h.amounts.get(t.date) ?? 0, minutes));
  h.skips?.delete(t.date);
  if (minutes >= h.goal.target) h.dates.add(t.date);
}
const timerView = (h, date) => (h.timer?.date === date ? { running: h.timer.since !== null, seconds: timerSeconds(h.timer), target: h.timer.target } : null);
const dto = (h, asOf = TODAY, sk = skipsOf(h)) => (settleTimer(h), {
  timer: timerView(h, asOf),
  kind: h.kind ?? "build", cleanSince: h.cleanSince ?? null, slipped: isBreak(h) && h.slips.has(asOf),
  id: h.id, name: h.name, group: h.group, time: h.time ?? null, done: h.dates.has(asOf),
  streak: isBreak(h) && h.slips.has(asOf) ? 0 : streak(h.schedule, h.dates, asOf, sk), streakUnit: h.schedule.type === "weekly" ? "week" : "day",
  schedule: h.schedule, due: dueOn(h.schedule, asOf, h.dates, sk),
  ...(h.schedule.type === "weekly" ? { weekDone: countIn(h.dates, startOfWeek(asOf), asOf), weekTarget: weekTarget(h.schedule, sk, startOfWeek(asOf)) } : {}),
  rate7: rate7(h.schedule, h.dates, asOf, sk),
  skipped: !h.dates.has(asOf) && sk.has(asOf),
  onBreak: pausedOf(h).has(asOf),
  history: Array.from({ length: 7 }, (_, i) => h.dates.has(addDays(asOf, i - 7))),
  goal: h.goal ?? null,
  note: h.notes?.get(asOf) ?? null,
  position: h.position ?? null,
  icon: h.icon ?? null,
  color: h.color ?? null,
  reminders: h.reminders ?? [],
  amount: h.goal ? Math.max(h.amounts?.get(asOf) ?? 0, h.dates.has(asOf) ? h.goal.target : 0) : h.dates.has(asOf) ? 1 : 0,
});
// like the real API: "HH:mm", at most 5, sorted, no repeats
const remindersFrom = (r) => {
  if (r === undefined) return [];
  if (!Array.isArray(r) || r.length > 5 || r.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw bad("Reminders must be up to 5 HH:mm times");
  return [...new Set(r)].sort();
};
const goalFrom = (g) => {
  if (!g) return null;
  if (g.timed && !(g.target >= 1 && g.target <= 480)) throw bad("At most 480 minutes");
  return { target: g.target, unit: g.unit || null, ...(g.timed ? { timed: true } : {}) };
};
function dayStats(u, date) {
  let total = 0, done = 0;
  for (const h of u.habits) {
    if (h.created > date) continue;
    const isDone = h.dates.has(date);
    if (isDone || dueOn(h.schedule, date, h.dates, skipsOf(h))) { total++; if (isDone) done++; }
  }
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}
const avg = (days) => { const real = days.filter((d) => d.total > 0); return real.length ? Math.round(real.reduce((s, d) => s + d.percent, 0) / real.length) : null; };
// ---------- Loop Plus (a stand-in for loop-server/src/services/billing.ts) ----------
// u.billing.mode: "everyone" (PRO_FOR_ALL, the default), "trial", "free", "plus". Set with POST /__test/billing.
const billingOf = (u) => (u.billing ??= { mode: "everyone", available: true, period: "year", cancelAtEnd: false, nextPeriod: null });
const proOf = (u) => billingOf(u).mode !== "free";
const PLUS_PRICES = { month: 99, year: 799 };
const isoIn = (days) => new Date(Date.parse(`${TODAY}T12:00:00Z`) + days * 86400000).toISOString();
function billingView(u) {
  const b = billingOf(u);
  const plus = b.mode === "plus";
  return {
    plan: proOf(u) ? "Plus" : "Free", everyone: b.mode === "everyone", available: b.available, prices: PLUS_PRICES,
    trial: b.mode === "trial" ? { endsAt: isoIn(9), daysLeft: 9 } : null, trialUsed: b.mode === "free",
    subscription: plus ? { period: b.period, nextPeriod: b.cancelAtEnd ? null : b.nextPeriod, status: "active", renewsAt: b.cancelAtEnd ? null : isoIn(b.period === "year" ? 365 : 30), endsAt: b.cancelAtEnd ? isoIn(b.period === "year" ? 365 : 30) : null, cancelAtEnd: b.cancelAtEnd } : null,
    gifted: false,
  };
}
function billingRoute(m, path, body, u) {
  const b = billingOf(u);
  if (path === "/api/v1/billing" && m === "GET") return [200, billingView(u)];
  if (path === "/api/v1/billing/subscribe" && m === "POST") {
    if (!b.available) throw new HttpError(503, "BILLING_OFF", "Payments aren’t set up yet.");
    if (b.mode === "plus" && !b.cancelAtEnd) throw new HttpError(409, "ALREADY_PLUS", "You already have Loop Plus.");
    if (body.period !== "month" && body.period !== "year") throw new HttpError(400, "VALIDATION", "Pick monthly or yearly");
    b.pendingPeriod = body.period;
    return [200, { subscriptionId: "sub_mock1", keyId: "rzp_test_mock", period: body.period, amount: PLUS_PRICES[body.period], prefill: { name: u.name ?? "", email: u.email } }];
  }
  if (path === "/api/v1/billing/confirm" && m === "POST") {
    if (body.signature !== "sig_ok" || body.subscriptionId !== "sub_mock1") throw new HttpError(400, "BAD_SIGNATURE", "We couldn’t confirm that payment. If you were charged, Plus turns on within a few minutes.");
    Object.assign(b, { mode: "plus", period: b.pendingPeriod ?? "year", cancelAtEnd: false, nextPeriod: null });
    return [200, billingView(u)];
  }
  if (path === "/api/v1/billing/cancel" && m === "POST") {
    if (b.mode !== "plus") throw new HttpError(409, "NO_SUBSCRIPTION", "You don’t have a Loop Plus subscription.");
    b.cancelAtEnd = true; b.nextPeriod = null;
    return [200, billingView(u)];
  }
  if (path === "/api/v1/billing/switch" && m === "POST") {
    if (b.mode !== "plus") throw new HttpError(409, "NO_SUBSCRIPTION", "You don’t have a Loop Plus subscription.");
    if (b.upi) throw new HttpError(409, "SWITCH_NOT_SUPPORTED", "Plans paid with UPI Autopay can’t switch period. Cancel Plus, then pick the other period once it ends.");
    b.nextPeriod = body.period === b.period ? null : body.period;
    return [200, billingView(u)];
  }
  return null;
}

const userDto = (u) => ({ id: u.id, email: u.email, emailVerified: u.emailVerified, pendingEmail: u.pendingEmail, name: u.name, timezone: u.timezone, locale: u.locale, language: u.language ?? null, weekStartsOn: u.weekStartsOn, reminderEnabled: u.reminderEnabled, reminderTime: u.reminderTime, timeFormat: u.timeFormat ?? null, moodEnabled: u.moodEnabled !== false, periodEnabled: u.periodEnabled === true, reviewOnToday: u.reviewOnToday !== false, reviewEmail: !!u.reviewEmail, twoStepEnabled: !!u.twoStep });

// the parsed JSON body; the raw text rides along (not enumerable) for file uploads like import
function readBody(req) { return new Promise((resolve) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { let o = {}; try { o = b ? JSON.parse(b) : {}; } catch { o = {}; } if (!o || typeof o !== "object") o = {}; Object.defineProperty(o, "__raw", { value: b }); resolve(o); }); }); }

// ---------- import (a small stand-in for loop-server/src/lib/import: Loop JSON backups and date,habit CSVs) ----------
function readImport(raw) {
  const dropped = { future: 0, tooOld: 0, unreadable: 0 };
  const habits = [];
  const add = (name, kind = "build") => { let h = habits.find((x) => x.name.toLowerCase() === name.toLowerCase()); if (!h) habits.push((h = { key: habits.length, name, kind, done: new Set(), skips: new Set(), slips: new Set() })); return h; };
  const ok = (d) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d ?? "")) return (dropped.unreadable++, null); if (d > TODAY) return (dropped.future++, null); if (d < "2000-01-01") return (dropped.tooOld++, null); return d; };
  const text = (raw ?? "").replace(/^\uFEFF/, "");
  if (!text.trim()) throw bad("That file is empty.");
  if (text.trimStart().startsWith("{")) {
    let data; try { data = JSON.parse(text); } catch { throw bad("This JSON file looks damaged."); }
    if (data?.format !== "loop-export") throw bad("This JSON file isn't a Loop backup.");
    const byId = new Map();
    for (const h of data.habits ?? []) if (!h.deletedAt) byId.set(h.id, add(h.name, h.kind === "break" ? "break" : "build"));
    for (const c of data.checkIns ?? []) { const h = byId.get(c.habitId), d = ok(c.date); if (h && d) h.done.add(d); }
    for (const c of data.skips ?? []) { const h = byId.get(c.habitId), d = ok(c.date); if (h && d) h.skips.add(d); }
    for (const c of data.slips ?? []) { const h = byId.get(c.habitId), d = ok(c.date); if (h && d) h.slips.add(d); }
    return { source: "loop-json", habits, dropped, extras: { pauses: (data.pauses ?? []).length, tasks: (data.tasks ?? []).length, waterEntries: (data.water?.entries ?? []).length, sleepEntries: (data.sleep?.entries ?? []).length, moodEntries: (data.mood?.entries ?? []).length, moneyEntries: (data.money?.entries ?? []).length, goals: (data.goals ?? []).length } };
  }
  const [head, ...lines] = text.split(/\r?\n/).filter((l) => l.trim());
  const cols = (head ?? "").toLowerCase().split(",").map((c) => c.trim());
  if (!cols.includes("date") || !cols.includes("habit")) throw bad("Loop couldn't read this CSV. It needs a header row with at least “date” and “habit” columns. Download the template to see the layout.");
  for (const line of lines) {
    const cells = line.split(","), get = (k) => (cells[cols.indexOf(k)] ?? "").trim();
    const d = ok(get("date")); const name = get("habit"); if (!name) { dropped.unreadable++; continue; }
    const h = add(name); if (!d) continue;
    const st = get("status").toLowerCase();
    if (st === "skipped" || st === "skip") h.skips.add(d); else if (st === "slipped") h.slips.add(d); else h.done.add(d);
  }
  return { source: "csv", habits, dropped, extras: { pauses: 0, tasks: 0, waterEntries: 0, sleepEntries: 0 } };
}
function importPreview(u, file) {
  const match = (h) => u.habits.find((e) => e.name.toLowerCase() === h.name.toLowerCase() && (e.kind ?? "build") === h.kind) ?? null;
  return {
    source: file.source,
    habits: file.habits.map((h) => { const ds = [...h.done, ...h.skips, ...h.slips].sort(); const m = match(h); return { key: h.key, name: h.name, kind: h.kind, checkIns: h.kind === "break" ? 0 : h.done.size, skips: h.skips.size, slips: h.slips.size, notes: 0, from: ds[0] ?? null, to: ds.at(-1) ?? null, match: m ? { id: m.id, name: m.name } : null }; }),
    existing: u.habits.map((e) => ({ id: e.id, name: e.name, kind: e.kind ?? "build" })),
    extras: file.extras, dropped: file.dropped,
  };
}
function runImport(u, file, header) {
  const choices = new Map();
  for (const part of (header ?? "").split(";").filter(Boolean)) { const m = /^(\d+)=(new|skip|merge:(\w+))$/.exec(part.trim()); if (!m) throw bad("Unreadable import choices"); choices.set(Number(m[1]), m[3] ? { action: "merge", into: m[3] } : { action: m[2] }); }
  const sum = { habitsAdded: 0, habitsMerged: 0, checkIns: 0, amounts: 0, skips: 0, slips: 0, notes: 0, pauses: 0, tasks: 0, waterEntries: 0, sleepEntries: 0, alreadyThere: 0, dropped: file.dropped };
  for (const h of file.habits) {
    const preview = importPreview(u, { ...file, habits: [h] }).habits[0];
    const c = choices.get(h.key) ?? (preview.match ? { action: "merge", into: preview.match.id } : { action: "new" });
    if (c.action === "skip") continue;
    let target;
    if (c.action === "merge") { target = u.habits.find((e) => e.id === c.into); if (!target) throw bad(`Pick a habit to merge “${h.name}” into`); sum.habitsMerged++; }
    else {
      const first = [...h.done, ...h.skips, ...h.slips].sort()[0] ?? TODAY;
      target = h.kind === "break" ? { id: `h${S.nextId++}`, kind: "break", name: h.name, group: "Anytime", time: null, schedule: { type: "daily" }, goal: null, icon: null, color: null, reminders: [], createdOn: first, cleanSince: first, slips: new Set() } : { id: `h${S.nextId++}`, name: h.name, group: "Anytime", time: null, schedule: { type: "daily" }, goal: null, icon: null, color: null, reminders: [], amounts: new Map(), created: first, dates: new Set() };
      if (h.kind === "break") syncClean(target);
      u.habits.push(target); sum.habitsAdded++;
    }
    if (isBreak(target)) { for (const d of h.slips) { if (target.slips.has(d)) sum.alreadyThere++; else { target.slips.add(d); sum.slips++; } } syncClean(target); continue; }
    for (const d of h.done) { if (target.dates.has(d)) sum.alreadyThere++; else { target.dates.add(d); sum.checkIns++; if (d < target.created) target.created = d; } }
    for (const d of h.skips) if (!target.dates.has(d) && !(target.skips ?? new Set()).has(d)) { (target.skips ??= new Set()).add(d); sum.skips++; }
  }
  return sum;
}
const cookieOf = (req) => /(?:^|;\s*)loop_session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
const sessionUser = (req) => { const email = S.sessions.get(cookieOf(req) ?? ""); return email ? S.users.get(email) : undefined; };

const MOCK_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const MOCK_TOTP = "123456";
const MOCK_BACKUP_CODES = ["7Q4K-9XRM", "M6HF-3BZC", "T4NE-7GDS", "B5YH-6RFT", "H7AS-4QJD", "D2LP-8WTN", "R9VJ-5KQA", "X8CW-2PLM", "K3ZU-9NVE", "P2MG-8CXL"];

class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const bad = (message) => new HttpError(400, "VALIDATION_ERROR", message);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** What the signed-in devices list shows about a session. */
function meta(token, userAgent) {
  (S.sessionMeta ??= new Map()).set(token, { id: token.slice(0, 24), userAgent, createdAt: new Date().toISOString() });
}

function newSession(res, email, userAgent = null) {
  const token = randomBytes(16).toString("hex");
  S.sessions.set(token, email);
  meta(token, userAgent);
  if (!S.blockCookie) res.setHeader("Set-Cookie", `loop_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
  return token;
}


// ---------- water (a simpler copy of loop-server src/lib/water.ts and water-stats.ts: the basic rules only) ----------
const ML_PER_KG = { Male: [35, 30], Female: [31, 27], Unspecified: [33, 29] };
const FLOOR = { Male: 2000, Female: 1600, Unspecified: 1800 };
const CLIMATE = { Temperate: 0, Warm: 250, Hot: 500 };
const YEAR = Number(TODAY.slice(0, 4));
const WATER_DEFAULTS = { enabled: true, heightCm: null, weightKg: null, birthYear: null, sex: null, climate: "Temperate", customTargetMl: null, unit: "ml", advanced: false, temperatureC: null, humidityPct: null, altitudeMeters: null, foodFraction: null, wakeHours: null, glassSizeMl: null, sweatRateLPerHr: null, maxFluidLimitMl: null };
function waterMissing(s) { const m = []; if (!s?.weightKg) m.push("weight"); if (!s?.birthYear) m.push("birthYear"); if (!s?.sex) m.push("sex"); return m; }
function waterSuggest(s) {
  if (waterMissing(s).length) return null;
  const age = YEAR - s.birthYear; if (age < 18) return null;
  let bmi = null, used = s.weightKg;
  if (s.heightCm) { const m2 = (s.heightCm / 100) ** 2; bmi = Math.round((s.weightKg / m2) * 10) / 10; if (s.weightKg > 25 * m2) used = 25 * m2 + 0.4 * (s.weightKg - 25 * m2); }
  const rate = ML_PER_KG[s.sex][age >= 55 ? 1 : 0];
  const baseMl = Math.round(Math.min(Math.max(used * rate, FLOOR[s.sex]), 4000) / 50) * 50;
  const band = bmi === null ? null : bmi < 18.5 ? "under" : bmi < 25 ? "healthy" : bmi < 30 ? "over" : "obese";
  return { bmi, band, age, weightUsedKg: Math.round(used * 10) / 10, mlPerKg: rate, floorMl: FLOOR[s.sex], baseMl };
}
function waterTarget(s, day) {
  const base = s.customTargetMl ?? waterSuggest(s)?.baseMl ?? null;
  if (base === null) return null;
  const minutes = day?.exerciseMinutes ?? 0, ex = Math.round((minutes / 30) * 350), cl = CLIMATE[s.climate], targetMl = base + ex + cl;
  return { mode: s.customTargetMl != null ? "custom" : "basic", baseMl: base, exerciseMl: ex, climateMl: cl, altitudeMl: 0, feverMl: 0, lifestyleMl: 0, extraLossMl: 0, foodMl: 0, targetMl, glasses: Math.ceil(targetMl / 250), mlPerWakingHour: Math.round(targetMl / 16), clampedByLimit: false, warnings: [] };
}
function waterDay(u, date) {
  const w = u.water, day = w.days.get(date), entries = w.entries.filter((e) => e.date === date).sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  const t = waterTarget(w.settings, day);
  return { date, isToday: date === TODAY, entries: entries.map(({ id, amountMl, loggedAt }) => ({ id, amountMl, loggedAt })), totalMl: entries.reduce((a, e) => a + e.amountMl, 0), exerciseMinutes: day?.exerciseMinutes ?? 0, exerciseIntensity: day?.exerciseIntensity ?? null, caffeinatedDrinks: day?.caffeinatedDrinks ?? null, alcoholicDrinks: day?.alcoholicDrinks ?? null, bodyTempC: day?.bodyTempC ?? null, extraLossMl: day?.extraLossMl ?? null, targetMl: t?.targetMl ?? null, breakdown: t };
}
const waterOverview = (u) => !u.water ? { pro: proOf(u), settings: null, suggestion: null, missing: ["weight", "birthYear", "sex"], today: null } : { pro: proOf(u), settings: u.water.settings, suggestion: waterSuggest(u.water.settings), missing: waterMissing(u.water.settings), today: waterDay(u, TODAY) };
/** Minutes past midnight in India time (the demo account's zone) for an ISO instant. */
const istMinute = (iso) => { const d = new Date(new Date(iso).getTime() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const istDate = (iso) => new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(0, 10);
function waterStatsFor(u, rangeDays) {
  const w = u.water, totals = new Map(), byDay = new Map();
  let first = null;
  for (const e of w.entries) { totals.set(e.date, (totals.get(e.date) ?? 0) + e.amountMl); (byDay.get(e.date) ?? byDay.set(e.date, []).get(e.date)).push(e); if (!first || e.date < first) first = e.date; }
  const tracked = (d) => first !== null && d >= first && d <= TODAY;
  const targetOn = (d) => waterTarget(w.settings, w.days.get(d))?.targetMl ?? null;
  const met = (d) => { const t = targetOn(d); return t !== null && (totals.get(d) ?? 0) >= t; };
  const start = addDays(TODAY, -(rangeDays - 1)), yesterday = addDays(TODAY, -1), days = [];
  for (let d = start; d <= TODAY; d = addDays(d, 1)) days.push({ date: d, totalMl: totals.get(d) ?? 0, targetMl: targetOn(d), tracked: tracked(d) });
  const finishedIn = (a, b) => { const o = []; for (let d = a; d <= b; d = addDays(d, 1)) if (tracked(d)) o.push(d); return o; };
  const finished = finishedIn(start, yesterday), previous = finishedIn(addDays(start, -rangeDays), addDays(start, -1));
  const avg = (ds) => ds.length ? Math.round(ds.reduce((a, d) => a + (totals.get(d) ?? 0), 0) / ds.length) : null;
  const inRange = days.filter((d) => d.tracked);
  const best = inRange.reduce((b, d) => d.totalMl > 0 && (!b || d.totalMl > b.totalMl) ? d : b, null);
  const slots = Array(12).fill(0), firsts = [], lasts = [], amounts = []; let drinks = 0;
  const fin = new Set(finished);
  const median = (v) => { if (!v.length) return null; const s2 = [...v].sort((a, b) => a - b); return s2[Math.floor((s2.length - 1) / 2)]; };
  for (const d of inRange) {
    const list = byDay.get(d.date) ?? [];
    for (const e of list) { amounts.push(e.amountMl); if (istDate(e.loggedAt) === e.date) slots[Math.floor(istMinute(e.loggedAt) / 120)] += e.amountMl; }
    if (fin.has(d.date)) { drinks += list.length; const mins = list.filter((e) => istDate(e.loggedAt) === e.date).map((e) => istMinute(e.loggedAt)); if (mins.length) { firsts.push(Math.min(...mins)); lasts.push(Math.max(...mins)); } }
  }
  const wsum = Array(7).fill(0), wcount = Array(7).fill(0);
  for (const d of finished) { wsum[weekday(d)] += totals.get(d) ?? 0; wcount[weekday(d)]++; }
  let streak = 0; for (let d = yesterday; tracked(d) && met(d); d = addDays(d, -1)) streak++; if (met(TODAY)) streak++;
  let month = 0; for (const [d, t] of totals) if (d.startsWith(TODAY.slice(0, 7)) && d <= TODAY) month += t;
  const hhmm = (m) => m === null ? null : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { rangeDays, days, averageMl: avg(finished), previousAverageMl: avg(previous), goalMet: finished.filter(met).length, countedDays: finished.length, bestDay: best ? { date: best.date, totalMl: best.totalMl } : null, byTwoHours: slots.map((v) => inRange.length ? Math.round(v / inRange.length) : 0), byWeekday: wsum.map((v, i) => wcount[i] ? Math.round(v / wcount[i]) : null), drinksPerDay: finished.length ? Math.round((drinks / finished.length) * 10) / 10 : null, usualDrinkMl: median(amounts), firstDrink: hhmm(median(firsts)), lastDrink: hhmm(median(lasts)), streak, monthTotalMl: month, unit: w.settings.unit };
}
/** Test control: a set-up account with about 60 days of drinks, the same every run. */
function seedWater(u) {
  u.water = { settings: { ...WATER_DEFAULTS, heightCm: 175, weightKg: 70, birthYear: 1998, sex: "Male" }, entries: [], days: new Map() };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (date, h, m) => new Date(Date.UTC(...date.split("-").map((x, i) => i === 1 ? Number(x) - 1 : Number(x)), h, m) - 330 * 60000).toISOString();
  for (let i = 60; i >= 1; i--) {
    const date = addDays(TODAY, -i), weekend = [0, 6].includes(weekday(date));
    const times = [[7, 5], [8, 40], [10, 15], [11, 50], [13, 30], [15, 20], [17, 45], [20, 30]];
    for (const [h, mm] of times) { if (rnd() < (weekend ? 0.3 : 0.12)) continue; u.water.entries.push({ id: `w${S.nextId++}`, date, amountMl: [250, 330, 330, 500][Math.floor(rnd() * 4)], loggedAt: at(date, h, mm + Math.floor(rnd() * 10)) }); }
  }
  for (const [h, mm, ml] of [[7, 5, 250], [8, 15, 250], [10, 50, 500], [12, 35, 250]]) u.water.entries.push({ id: `w${S.nextId++}`, date: TODAY, amountMl: ml, loggedAt: at(TODAY, h, mm) });
}


// ---------- habit analytics (a copy of loop-server src/lib/habit-stats.ts) ----------
function habitStatsFor(u, rangeDays) {
  const start = addDays(TODAY, -(rangeDays - 1)), yesterday = addDays(TODAY, -1), prevStart = addDays(start, -rangeDays), prevEnd = addDays(start, -1);
  const days = (a, b) => { const o = []; for (let d = a; d <= b; d = addDays(d, 1)) o.push(d); return o; };
  const pct = (done, total) => total ? Math.round((done / total) * 100) : null;
  const mean = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  const paused = new Set(); for (const p of S.pauses ?? []) for (let d = p.from; d <= p.to; d = addDays(d, 1)) paused.add(d);
  const hs = u.habits.map((h) => {
    const sk = skipsOf(h), status = new Map();
    for (const d of days(prevStart, TODAY)) { if (d < h.created) continue; if (h.dates.has(d)) status.set(d, "done"); else if (dueOn(h.schedule, d, h.dates, sk)) status.set(d, "missed"); }
    return { h, status, ref: { id: h.id, name: h.name, icon: h.icon ?? null, color: h.color ?? null } };
  });
  const percents = new Map(days(prevStart, TODAY).map((d) => { let done = 0, total = 0; for (const x of hs) { const st = x.status.get(d); if (st) { total++; if (st === "done") done++; } } return [d, pct(done, total)]; }));
  const finished = (a, b) => days(a, b).map((d) => percents.get(d)).filter((p) => p !== null);
  const completion = mean(finished(start, yesterday)), previousCompletion = mean(finished(prevStart, prevEnd));
  let trend;
  if (rangeDays <= 30) trend = { unit: "day", points: days(start, TODAY).map((d) => ({ date: d, percent: percents.get(d) })) };
  else { const points = []; for (let ws = startOfWeek(start); ws <= TODAY; ws = addDays(ws, 7)) { const a = ws < start ? start : ws, b = addDays(ws, 6) > TODAY ? TODAY : addDays(ws, 6); points.push({ date: ws, percent: mean(finished(a, b)) }); } trend = { unit: "week", points }; }
  const rate = (x, a, b) => { let done = 0, total = 0; for (const d of days(a, b)) { const st = x.status.get(d); if (st) { total++; if (st === "done") done++; } } return { rate: pct(done, total), total, done }; };
  const movers = [];
  for (const x of hs) { const a = rate(x, prevStart, prevEnd), b = rate(x, start, yesterday); if (a.total < 4 || b.total < 4 || Math.abs(b.rate - a.rate) < 10) continue; movers.push({ ...x.ref, from: a.rate, to: b.rate }); }
  const ch = (m) => m.to - m.from;
  const per = [[], [], [], [], [], [], []]; for (const d of days(start, yesterday)) { const p = percents.get(d); if (p !== null) per[weekday(d)].push(p); }
  const byWeekday = per.map((xs) => xs.length >= 2 ? mean(xs) : null);
  const order = (d) => (d - WEEK_STARTS_ON + 7) % 7;
  const ranked = byWeekday.map((p, day) => ({ day, percent: p })).filter((x) => x.percent !== null);
  const best = [...ranked].sort((a, b) => b.percent - a.percent || order(a.day) - order(b.day)), worst = [...ranked].sort((a, b) => a.percent - b.percent || order(a.day) - order(b.day));
  const enough = ranked.length >= 2 && best[0].percent !== worst[0].percent;
  const byTimeOfDay = {}; for (const g of ["Morning", "Afternoon", "Evening", "Anytime"]) { let done = 0, total = 0; for (const x of hs) if (x.h.group === g) { const r = rate(x, start, yesterday); done += r.done; total += r.total; } byTimeOfDay[g] = pct(done, total); }
  const countHabits = hs.filter((x) => x.h.goal).map((x) => { const am = []; let hit = 0; for (const d of days(start, yesterday)) { const st = x.status.get(d); if (!st) continue; am.push(st === "done" ? Math.max(x.h.amounts?.get(d) ?? 0, x.h.goal.target) : (x.h.amounts?.get(d) ?? 0)); if (st === "done") hit++; } return { ...x.ref, goalTarget: x.h.goal.target, goalUnit: x.h.goal.unit, averageAmount: am.length ? Math.round((am.reduce((a, b) => a + b, 0) / am.length) * 10) / 10 : null, goalHit: hit, countedDays: am.length }; });
  const ownSkips = (x) => [...(x.h.skips ?? [])].filter((d) => d >= start && d <= TODAY && !paused.has(d)).length;
  let water = null;
  if (u.water) {
    let first = null; for (const e of u.water.entries) if (!first || e.date < first) first = e.date;
    const met = [], missed = [];
    for (const d of days(start, yesterday)) { if (!first || d < first) continue; const wd = waterDay(u, d); const p = percents.get(d); if (wd.targetMl === null || p === null) continue; (wd.totalMl >= wd.targetMl ? met : missed).push(p); }
    if (met.length >= 5 && missed.length >= 5) water = { metPercent: mean(met), missedPercent: mean(missed), metDays: met.length, missedDays: missed.length };
  }
  return { pro: proOf(u), rangeDays, completion, previousCompletion, delta: completion !== null && previousCompletion !== null ? completion - previousCompletion : null, trend,
    improving: movers.filter((m) => ch(m) > 0).sort((a, b) => ch(b) - ch(a)).slice(0, 3), slipping: movers.filter((m) => ch(m) < 0).sort((a, b) => ch(a) - ch(b)).slice(0, 3),
    byWeekday, bestWeekday: enough ? best[0] : null, worstWeekday: enough ? worst[0] : null, byTimeOfDay, countHabits,
    skips: hs.reduce((n, x) => n + ownSkips(x), 0), pausedDays: days(start, TODAY).filter((d) => paused.has(d)).length,
    mostSkipped: hs.map((x) => ({ ...x.ref, days: ownSkips(x) })).filter((x) => x.days > 0).sort((a, b) => b.days - a.days).slice(0, 3),
    water, habits: hs.map((x) => { const r = rate(x, start, yesterday); return { id: x.h.id, rate: r.rate, countedDays: r.total }; }) };
}
/** Test control: about 120 days of varied habit history (a count habit, skips, a break), the same every run. */
/** Two habits to break: one clean for weeks with an old slip, one that slipped yesterday. */
function seedBreak(u) {
  const mk = (name, icon, color, cleanSince, slips) => { const h = { id: `h${S.nextId++}`, kind: "break", name, group: "Anytime", time: null, schedule: { type: "daily" }, goal: null, icon, color, reminders: [], createdOn: addDays(TODAY, -10), cleanSince, slips: new Set(slips) }; syncClean(h); u.habits.push(h); return h; };
  mk("No phone in bed", null, null, addDays(TODAY, -40), [addDays(TODAY, -19)]);
  mk("No sugary drinks", null, null, addDays(TODAY, -20), [addDays(TODAY, -6), addDays(TODAY, -1)]);
}
function seedHabits(u) {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // chance of doing each habit: [before, the last 30 days], lower on Saturdays
  const odds = { h1: [0.75, 0.88], h2: [0.8, 0.82], h3: [0.6, 0.6], h4: [0.55, 0.86], h5: [0.7, 0.93], h6: [0.8, 0.8], h7: [0.82, 0.7], h8: [0.78, 0.55] };
  for (const h of u.habits) {
    h.created = addDays(TODAY, -120); h.dates = new Set(); h.skips = new Set();
    const [before, recent] = odds[h.id] ?? [0.7, 0.7];
    for (let i = 120; i >= 0; i--) { const d = addDays(TODAY, -i), p = (i < 30 ? recent : before) * (weekday(d) === 6 ? 0.75 : 1); if (rnd() < p) h.dates.add(d); }
  }
  const push = u.habits.find((h) => h.id === "h3");
  Object.assign(push, { name: "Push-ups", schedule: { type: "daily" }, goal: { target: 30, unit: "reps" }, amounts: new Map(), icon: "dumbbell", color: "green" });
  for (let i = 120; i >= 1; i--) { const d = addDays(TODAY, -i); const a = Math.round(14 + rnd() * 22); if (a >= 30) push.dates.add(d); else push.dates.delete(d); push.amounts.set(d, Math.min(a, 30)); }
  const look = { h1: ["sun", "blue"], h4: ["brain", "violet"], h5: ["book-open", "amber"], h7: ["pen-line", "teal"], h8: ["phone-off", "pink"] };
  for (const h of u.habits) if (look[h.id]) [h.icon, h.color] = look[h.id];
  for (const n of [4, 11, 19]) { const h = u.habits.find((x) => x.id === "h7"); h.skips.add(addDays(TODAY, -n)); h.dates.delete(addDays(TODAY, -n)); }
  S.pauses = [{ id: "p1", from: addDays(TODAY, -9), to: addDays(TODAY, -8), keepGoing: [] }];
}

// ---------- shared habits (mirrors loop-server src/lib/shared.ts and services/shared.ts) ----------
// S.shares: { id, weekly, since, members: [{ email, habitId }, { email, habitId }] }. S.invites: { id, token, email, habitId, expiresAt }.
const sharesOf = (u) => (S.shares ??= []).filter((s) => s.members.some((x) => x.email === u.email));
const invitesOf = (u) => (S.invites ??= []).filter((i) => i.email === u.email);
const owner = (x) => { const u = S.users.get(x.email); return { u, h: u?.habits.find((h) => h.id === x.habitId) }; };
const sideOf = (s, u) => ({ me: owner(s.members.find((x) => x.email === u.email)), friend: owner(s.members.find((x) => x.email !== u.email)) });
function sharedDay(h, d, since, today) {
  if (d < since) return "none";
  if (h.dates.has(d)) return "done";
  if (d > today) return "open";
  const due = dueOn(h.schedule, d, h.dates, h.skips ?? NONE);
  if (d === today && !(h.skips ?? NONE).has(d) && (due || h.schedule.type === "weekly")) return "open";
  return due ? "missed" : "off";
}
function sharedWeek(h, d, since, today) {
  const ws = startOfWeek(d); let done = 0;
  for (let i = 0; i < 7; i++) { const x = addDays(ws, i); if (x >= since && x <= today && h.dates.has(x)) done++; }
  return { done, target: weekTarget(h.schedule, h.skips ?? NONE, ws) };
}
function sharedStreak(a, b, s, today) {
  const out = { unit: s.weekly ? "week" : "day", current: 0, best: 0, together: 0, counted: 0 };
  const week = (h, ws) => { const { done, target } = sharedWeek(h, ws, s.since, today); return target === 0 && done === 0 ? "off" : done >= target ? "done" : addDays(ws, 6) >= today ? "open" : s.since > ws ? "off" : "missed"; };
  for (let d = s.weekly ? startOfWeek(s.since) : s.since; d <= today; d = addDays(d, s.weekly ? 7 : 1)) {
    const [x, y] = [a, b].map((h) => (s.weekly ? week(h, d) : sharedDay(h, d, s.since, today)));
    if (x === "done" && y === "done") { out.current++; out.together++; out.counted++; out.best = Math.max(out.best, out.current); continue; }
    if (x === "open" || y === "open" || (x === "off" && y === "off")) continue;
    out.counted++;
    if (x === "missed" || y === "missed") out.current = 0;
  }
  return out;
}
function shareDto(s, u, date = TODAY) {
  const { me, friend } = sideOf(s, u);
  return { id: s.id, habitId: me.h.id, habitName: me.h.name, since: s.since, friend: { name: friend.u.name, status: sharedDay(friend.h, date, s.since, TODAY), ...(s.weekly ? { week: sharedWeek(friend.h, date, s.since, TODAY) } : {}) }, streak: sharedStreak(me.h, friend.h, s, date) };
}
const inviteDto = (i) => ({ id: i.id, habitId: i.habitId, habitName: owner(i).h.name, expiresAt: i.expiresAt });
const endSharing = (habitId) => { S.shares = (S.shares ?? []).filter((s) => !s.members.some((x) => x.habitId === habitId)); S.invites = (S.invites ?? []).filter((i) => i.habitId !== habitId); };
const inWeek = () => new Date(Date.parse(`${TODAY}T06:30:00Z`) + 7 * 86400000).toISOString();
function canShare(u) {
  if (!u.emailVerified) throw new HttpError(403, "EMAIL_NOT_VERIFIED", "Verify your email first, then you can share habits.");
  if (!(u.name ?? "").trim()) throw new HttpError(400, "NAME_REQUIRED", "Add your name first, so your friend knows who you are.");
}
const openInvite = (token) => { const i = (S.invites ?? []).find((x) => x.token === token); if (!i || !owner(i).h) throw new HttpError(404, "INVITE_GONE", "This invite has been used, was cancelled or has expired. Ask your friend for a new link."); return i; };
function sharedRoute(m, path, q, body, need) {
  let r;
  if (path === "/api/v1/share-invites/preview" && m === "POST") {
    const i = openInvite(body.token), { u, h } = owner(i);
    return [200, { from: u.name, habit: { name: h.name, icon: h.icon ?? null, color: h.color ?? null, schedule: h.schedule, goal: h.goal ?? null }, expiresAt: i.expiresAt }];
  }
  const u = need();
  if (path === "/api/v1/shared" && m === "GET") { const date = q.get("date") ?? TODAY; return [200, { shares: sharesOf(u).filter((s) => date === TODAY || s.since <= date).map((s) => shareDto(s, u, date)), invites: invitesOf(u).map(inviteDto) }]; }
  if (path === "/api/v1/shared/invites" && m === "POST") {
    canShare(u);
    const h = u.habits.find((x) => x.id === body.habitId);
    if (!h) throw new HttpError(404, "NOT_FOUND", "Habit not found");
    if (isBreak(h)) throw bad("Habits to break can't be shared");
    if (sharesOf(u).some((s) => s.members.some((x) => x.habitId === h.id))) throw new HttpError(409, "ALREADY_SHARED", "You already share this habit with a friend.");
    S.invites = (S.invites ?? []).filter((i) => i.habitId !== h.id);
    const i = { id: `i${S.nextId++}`, token: randomBytes(24).toString("hex"), email: u.email, habitId: h.id, expiresAt: inWeek() };
    S.invites.push(i);
    return [201, { ...inviteDto(i), token: i.token }];
  }
  if ((r = /^\/api\/v1\/shared\/invites\/([^/]+)$/.exec(path)) && m === "DELETE") {
    if (!invitesOf(u).some((i) => i.id === r[1])) throw new HttpError(404, "NOT_FOUND", "Invite not found");
    S.invites = S.invites.filter((i) => i.id !== r[1]); return [204];
  }
  if (path === "/api/v1/shared/join" && m === "POST") {
    canShare(u);
    const i = openInvite(body.token), from = owner(i);
    if (i.email === u.email) throw new HttpError(409, "OWN_INVITE", "This is your own invite. Send it to a friend.");
    let h = body.habitId && u.habits.find((x) => x.id === body.habitId);
    if (body.habitId && !h) throw new HttpError(404, "NOT_FOUND", "Habit not found");
    if (!h) u.habits.push((h = { id: `h${S.nextId++}`, name: from.h.name, group: body.group ?? "Anytime", time: body.time ?? null, schedule: from.h.schedule, goal: from.h.goal ?? null, icon: from.h.icon ?? null, color: from.h.color ?? null, reminders: [], amounts: new Map(), created: TODAY, dates: new Set() }));
    S.invites = S.invites.filter((x) => x !== i);
    const s = { id: `s${S.nextId++}`, weekly: h.schedule.type === "weekly", since: TODAY, members: [{ email: i.email, habitId: i.habitId }, { email: u.email, habitId: h.id }] };
    (S.shares ??= []).push(s);
    return [201, shareDto(s, u)];
  }
  if ((r = /^\/api\/v1\/shared\/([^/]+)$/.exec(path))) {
    const s = sharesOf(u).find((x) => x.id === r[1]);
    if (!s) throw new HttpError(404, "NOT_FOUND", "Shared habit not found");
    if (m === "DELETE") { S.shares = S.shares.filter((x) => x !== s); return [204]; }
    const { me, friend } = sideOf(s, u), days = [];
    for (let n = 14; n >= 0; n--) { const date = addDays(TODAY, -n); if (date >= s.since) days.push({ date, me: sharedDay(me.h, date, s.since, TODAY), friend: sharedDay(friend.h, date, s.since, TODAY) }); }
    return [200, { ...shareDto(s, u), days }];
  }
  return null;
}
/** Demo shares "Morning walk" with Ravi and "Gym" (3 a week) with Meera, has a link out for "Read 20 pages", and an invite from Kiran (token GOOD_TOKEN). */
function seedShared(u, { invite = true } = {}) {
  const friend = (email, name, h) => { S.users.set(email, { id: `u-${name}`, email, password: "password123", name, emailVerified: true, pendingEmail: null, timezone: "Asia/Kolkata", locale: "en", weekStartsOn: 1, reminderEnabled: true, reminderTime: "20:00", habits: [{ group: "Morning", time: "07:00", created: "2026-01-01", ...h }] }); };
  u.name = "Asha";
  const walk = u.habits.find((h) => h.id === "h1"), gym = u.habits.find((h) => h.id === "h3"), read = u.habits.find((h) => h.id === "h5");
  Object.assign(walk, { name: "Morning walk", time: "07:00", icon: "footprints", dates: new Set(run(addDays(TODAY, -1), 21)) });
  Object.assign(gym, { name: "Gym", group: "Evening", time: "18:00", icon: "dumbbell", dates: new Set([...Array(5)].flatMap((_, w) => [0, 2, 4].map((n) => addDays(TODAY, -n - 7 * w)))) });
  gym.dates.delete(addDays(TODAY, -4));
  read.icon = "book-open";
  const ravi = new Set(run(TODAY, 15)); ravi.delete(addDays(TODAY, -10)); ravi.delete(addDays(TODAY, -6));
  friend("ravi@loop.local", "Ravi", { id: "f1", name: "Walk", schedule: { type: "daily" }, dates: ravi, skips: new Set([addDays(TODAY, -6)]) });
  friend("meera@loop.local", "Meera", { id: "f2", name: "Gym", schedule: { type: "weekly", times: 3 }, dates: new Set([1, 8, 10, 12, 15, 17, 19, 22, 24, 26].map((n) => addDays(TODAY, -n))) });
  friend("kiran@loop.local", "Kiran", { id: "f3", name: "Stretch for 5 minutes", icon: "sun", color: "amber", schedule: { type: "daily" }, dates: new Set() });
  S.shares = [
    { id: "s1", weekly: false, since: addDays(TODAY, -14), members: [{ email: u.email, habitId: "h1" }, { email: "ravi@loop.local", habitId: "f1" }] },
    { id: "s2", weekly: true, since: addDays(startOfWeek(TODAY), -21), members: [{ email: "meera@loop.local", habitId: "f2" }, { email: u.email, habitId: "h3" }] },
  ];
  S.invites = [{ id: "i2", token: GOOD_TOKEN, email: "kiran@loop.local", habitId: "f3", expiresAt: inWeek() }];
  if (invite) S.invites.push({ id: "i1", token: "unused", email: u.email, habitId: "h5", expiresAt: inWeek() });
}

// ---------- sleep (a simpler copy of loop-server src/lib/sleep.ts: limits, goal, the main stats) ----------
const SLEEP_MAX = 4;
const t12 = (v) => { const h = Number(v.slice(0, 2)); return `${h % 12 || 12}:${v.slice(3, 5)} ${h < 12 ? "AM" : "PM"}`; };
const toMin = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
const rangeLen = (a, b) => { const s = toMin(a), e = toMin(b); return e > s ? e - s : e + 1440 - s; };
const spanOf = (a, b) => ({ from: toMin(b) - rangeLen(a, b), to: toMin(b) });
const sleepOf = (u) => (u.sleep ??= { goal: null, entries: [] });
const sleepGoal = (u) => { const g = sleepOf(u).goal; const age = u.water?.settings?.birthYear ? YEAR - u.water.settings.birthYear : null; const sug = age === null || age < 13 ? null : age <= 17 ? 540 : age <= 64 ? 480 : 450; return { goalMinutes: g ?? sug ?? 480, customGoalMinutes: g, suggestedGoalMinutes: sug }; };
function sleepDay(u, date) {
  const list = sleepOf(u).entries.filter((e) => e.date === date).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "Night" ? -1 : 1));
  const sum = (k) => list.filter((e) => !k || e.kind === k).reduce((a, e) => a + e.minutes, 0);
  return { date, isToday: date === TODAY, pro: proOf(u), entries: list.map((e) => ({ ...e, crossesMidnight: !!(e.start && e.end && e.end <= e.start) })), totalMinutes: sum(), nightMinutes: sum("Night"), napMinutes: sum("Nap"), maxEntries: SLEEP_MAX, nextKind: list.some((e) => e.kind === "Night") ? "Nap" : "Night", ...sleepGoal(u) };
}
function saveSleep(u, existing, b) {
  const date = existing?.date ?? b.date ?? TODAY;
  if (date > TODAY) throw new HttpError(400, "FUTURE_DATE", "You can’t log sleep for a day that hasn’t happened yet.");
  const byRange = b.start !== undefined && b.end !== undefined;
  const start = byRange ? b.start : b.minutes !== undefined ? null : existing?.start ?? null;
  const end = byRange ? b.end : b.minutes !== undefined ? null : existing?.end ?? null;
  const minutes = start && end ? rangeLen(start, end) : b.minutes ?? existing.minutes;
  const others = sleepOf(u).entries.filter((o) => o !== existing && o.date >= addDays(date, -1) && o.date <= addDays(date, 1));
  const same = others.filter((o) => o.date === date);
  if (minutes < 10) throw new HttpError(400, "TOO_SHORT", "A sleep must be at least 10 minutes.");
  if (minutes > 960) throw new HttpError(400, "TOO_LONG", "A sleep can be at most 16 hours.");
  if (same.length >= SLEEP_MAX) throw new HttpError(400, "TOO_MANY_SLEEPS", `${SLEEP_MAX} sleeps are already logged on this day. Edit one to change it.`);
  if (same.reduce((a, o) => a + o.minutes, 0) + minutes > 1200) throw new HttpError(400, "TOO_MUCH_SLEEP", "That makes more than 20 hours on one day. Check the times.");
  if (start && end) { const mine = spanOf(start, end); for (const o of others) { if (!o.start) continue; const sh = o.date === date ? 0 : o.date < date ? -1440 : 1440; const sp = spanOf(o.start, o.end); if (sp.from + sh < mine.to && mine.from < sp.to + sh) throw new HttpError(400, "OVERLAP", `It overlaps another sleep (${t12(o.start)} to ${t12(o.end)}).`); } }
  const kind = b.kind ?? existing?.kind ?? (same.some((o) => o.kind === "Night") ? "Nap" : "Night");
  if (existing) Object.assign(existing, { kind, minutes, start, end });
  else sleepOf(u).entries.push({ id: `s${S.nextId++}`, date, kind, minutes, start, end });
  return date;
}
function sleepStatsFor(u, rangeDays) {
  const { goalMinutes } = sleepGoal(u), ents = sleepOf(u).entries, first = addDays(TODAY, -(rangeDays - 1));
  const per = new Map(); for (const e of ents) { const p = per.get(e.date) ?? { night: 0, nap: 0 }; p[e.kind === "Night" ? "night" : "nap"] += e.minutes; per.set(e.date, p); }
  const days = []; for (let d = first; d <= TODAY; d = addDays(d, 1)) { const p = per.get(d); days.push({ date: d, nightMinutes: p?.night ?? 0, napMinutes: p?.nap ?? 0, logged: !!p }); }
  const logged = days.filter((d) => d.logged), tot = (d) => d.nightMinutes + d.napMinutes;
  const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  const med = (xs) => { if (!xs.length) return null; const s2 = [...xs].sort((a, b) => a - b), m2 = s2.length >> 1; return s2.length % 2 ? s2[m2] : Math.round((s2[m2 - 1] + s2[m2]) / 2); };
  const prev = []; for (let d = addDays(first, -rangeDays); d < first; d = addDays(d, 1)) { const p = per.get(d); if (p) prev.push(p.night + p.nap); }
  const inR = ents.filter((e) => e.date >= first && e.date <= TODAY);
  const spans = inR.filter((e) => e.kind === "Night" && e.start).sort((a, b) => a.date < b.date ? -1 : 1).map((e) => ({ date: e.date, ...spanOf(e.start, e.end) }));
  const hh = (m) => m === null ? null : `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, "0")}:${String(((m + 1440) % 1440) % 60).padStart(2, "0")}`;
  const bed = med(spans.map((s2) => s2.from)), wake = med(spans.map((s2) => s2.to));
  const nights = logged.filter((d) => d.nightMinutes > 0).sort((a, b) => b.nightMinutes - a.nightMinutes || (a.date < b.date ? -1 : 1));
  const debt = (n) => { const w = logged.filter((d) => d.date > addDays(TODAY, -n)); return w.length ? w.reduce((a, d) => a + Math.max(0, goalMinutes - tot(d)), 0) : null; };
  const pct = (d) => dayStats(u, d.date).percent;
  const full = logged.filter((d) => tot(d) >= goalMinutes).map((d) => pct(d)), short = logged.filter((d) => tot(d) < goalMinutes).map((d) => pct(d));
  const we = (d) => [0, 6].includes(weekday(d.date));
  return { pro: proOf(u), rangeDays, goalMinutes, days, averageMinutes: avg(logged.map(tot)), previousAverageMinutes: avg(prev), loggedDays: logged.length, goalMet: logged.filter((d) => tot(d) >= goalMinutes).length,
    bedtime: hh(bed), wakeTime: hh(wake), nights: spans.slice(-14), byWeekday: [0, 1, 2, 3, 4, 5, 6].map((w) => avg(logged.filter((d) => weekday(d.date) === w).map(tot))),
    weekdayAverage: avg(logged.filter((d) => !we(d)).map(tot)), weekendAverage: avg(logged.filter(we).map(tot)), napDays: logged.filter((d) => d.napMinutes > 0).length,
    usualNapMinutes: med(inR.filter((e) => e.kind === "Nap").map((e) => e.minutes)), longestNight: nights[0] ? { date: nights[0].date, minutes: nights[0].nightMinutes } : null,
    shortestNight: nights.length ? { date: nights.at(-1).date, minutes: nights.at(-1).nightMinutes } : null, debt7: debt(7), debt14: debt(14),
    bedtimeSpread: bed === null ? null : med(spans.map((s2) => Math.abs(s2.from - bed))), habitsAfterFull: avg(full), habitsAfterShort: avg(short) };
}
/** Test control: about 45 days of sleep, the same every run. */
function seedSleep(u) {
  const sl = sleepOf(u); sl.entries = [];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = (m) => `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, "0")}:${String(((m + 1440) % 1440) % 60).padStart(2, "0")}`;
  for (let i = 45; i >= 1; i--) {
    const date = addDays(TODAY, -i), weekend = [0, 6].includes(weekday(date));
    if (i === 17) continue; // a day with nothing logged
    const bed = -60 + Math.round(rnd() * 80 / 5) * 5 + (weekend ? 55 : 0), len = 375 + Math.round(rnd() * 140 / 5) * 5 + (weekend ? 40 : 0);
    sl.entries.push({ id: `s${S.nextId++}`, date, kind: "Night", minutes: len, start: t(bed), end: t(bed + len) });
    if (rnd() < 0.25) sl.entries.push({ id: `s${S.nextId++}`, date, kind: "Nap", minutes: [20, 30, 40, 45][Math.floor(rnd() * 4)], start: null, end: null });
  }
  sl.entries.push({ id: `s${S.nextId++}`, date: TODAY, kind: "Night", minutes: 450, start: "23:15", end: "06:45" });
  sl.entries.push({ id: `s${S.nextId++}`, date: TODAY, kind: "Nap", minutes: 45, start: null, end: null });
}

// ---------- period (the rules are in period.mjs) ----------
const PERIOD_EARLIEST = addDays(TODAY, -365);
const periodOf = (u) => (u.period ??= { settings: null, periods: [], days: [] });
function periodOverview(u) {
  const { settings, periods, days } = periodOf(u), r = periodRules;
  if (!settings) return { enabled: false, today: TODAY, earliest: PERIOD_EARLIEST, settings: null };
  return {
    enabled: u.periodEnabled === true, today: TODAY, earliest: PERIOD_EARLIEST, settings,
    periods: periods.map((p) => ({ ...p, lastDay: r.lastDayOf(p, TODAY) })), days, askEnd: r.needsEnd(periods, TODAY)?.start ?? null,
    usualCycle: r.usualCycle(periods, TODAY, settings), usualPeriod: r.usualPeriod(periods, settings), next: settings.predict ? r.nextPeriod(periods, TODAY, settings) : null,
    doctor: r.doctorReason(periods, TODAY, settings.predict), cycles: r.cyclesOf(periods, TODAY).slice(0, 13), noted: r.symptomsNoted(periods, days, TODAY), flowByDay: r.flowByDay(periods, days, TODAY),
  };
}
function periodRoute(u, what, m, body) {
  const r = periodRules, d = periodOf(u);
  const check = (date) => {
    if (date > TODAY) throw new HttpError(400, "FUTURE_DATE", "That day hasn’t happened yet.");
    if (date < PERIOD_EARLIEST) throw new HttpError(400, "TOO_OLD", "Days can be added up to a year back.");
  };
  if (what === "" && m === "GET") return periodOverview(u);
  if (what === "" && m === "DELETE") { u.period = undefined; u.periodEnabled = false; return periodOverview(u); }
  if (what === "/setup" && m === "POST") {
    if (body.agree !== true) throw bad("Agree first to turn this on");
    if (body.lastStart) check(body.lastStart);
    d.settings = { cycleLength: body.cycleLength ?? null, periodLength: body.periodLength ?? null, predict: true, remind: false };
    if (body.lastStart) d.periods = r.startPeriod(d.periods, body.lastStart, TODAY, body.periodLength ?? r.DEFAULT_PERIOD);
    u.periodEnabled = true;
    return periodOverview(u);
  }
  if (!d.settings) throw new HttpError(409, "PERIOD_NOT_SET_UP", "Turn on period tracking in Settings first.");
  if (what === "/settings" && m === "PATCH") { const { enabled, ...rest } = body; Object.assign(d.settings, rest); if (enabled !== undefined) u.periodEnabled = enabled; return periodOverview(u); }
  check(body.date);
  if (what === "/start" && m === "POST") d.periods = r.startPeriod(d.periods, body.date, TODAY, r.usualPeriod(d.periods, d.settings).days);
  else if (what === "/end" && m === "POST") d.periods = r.endPeriod(d.periods, body.date, TODAY);
  else if (what === "/remove" && m === "POST") d.periods = r.removePeriod(d.periods, body.date);
  else if (what === "/day" && m === "PUT") {
    d.periods = r.setPeriodDay(d.periods, body.date, body.period, TODAY);
    d.days = d.days.filter((x) => x.date !== body.date);
    const n = { date: body.date, flow: body.period ? (body.flow ?? null) : null, symptoms: body.symptoms ?? [], note: body.note || null };
    if (n.flow || n.symptoms.length || n.note) d.days.push(n);
  } else throw new HttpError(404, "NOT_FOUND", "Not found");
  d.days = d.days.map((x) => (r.periodOn(d.periods, x.date, TODAY) ? x : { ...x, flow: null })).filter((x) => x.flow || x.symptoms.length || x.note);
  return periodOverview(u);
}
/** Test control: six periods with notes, turned on. `shift` moves them back (a late one); `now` adds one that started that many days ago; `empty` has none. */
function seedPeriod(u, { shift = 0, now = null, empty = false } = {}) {
  const at = (n) => addDays(TODAY, -n - shift);
  const periods = empty ? [] : [[167, 5], [139, 5], [110, 4], [83, 5], [54, 6], [25, 5]].map(([n, len]) => ({ start: at(n), end: at(n - len + 1) }));
  const days = [];
  for (const [i, p] of periods.entries()) {
    const flows = ["medium", "heavy", "medium", "light", "light", "spots"];
    for (let k = 0, d = p.start; d <= p.end; k++, d = addDays(d, 1)) days.push({ date: d, flow: flows[k], symptoms: k < 2 ? ["cramps"] : [], note: null });
    if (i > 1) days.push({ date: addDays(p.start, -3), flow: null, symptoms: ["tired", ...(i > 2 ? ["bloated"] : [])], note: null });
    if (i === 3) days.push({ date: addDays(p.start, 12), flow: null, symptoms: ["headache"], note: null });
  }
  if (now !== null) periods.push({ start: addDays(TODAY, -now), end: null });
  u.period = { settings: { cycleLength: null, periodLength: null, predict: true, remind: false }, periods, days };
  u.periodEnabled = true;
}

// ---------- mood (a copy of loop-server src/lib/mood.ts) ----------
const MOOD_MAX = 5;
const moodsOf = (u) => (u.moods ??= []);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const mood2 = (xs) => (xs.length ? Math.round(mean(xs) * 100) / 100 : null);
function dayMoods(u) {
  const by = new Map(); for (const e of moodsOf(u)) (by.get(e.date) ?? by.set(e.date, []).get(e.date)).push(e.level);
  return new Map([...by].map(([d, xs]) => [d, mean(xs)]));
}
function moodDay(u, date) {
  const moods = dayMoods(u), week = []; for (let i = 0; i < 7; i++) { const v = moods.get(addDays(TODAY, -i)); if (v !== undefined) week.push(v); }
  return { date, isToday: date === TODAY, entries: moodsOf(u).filter((e) => e.date === date).reverse().map(({ id, level, tags, note, time }) => ({ id, level, tags, note, time })), mood: moods.get(date) ?? null, maxEntries: MOOD_MAX, lowStretch: date === TODAY && week.length >= 5 && mean(week) <= 2 };
}
function checkMood(body, date) {
  if (date > TODAY) throw new HttpError(400, "FUTURE_DATE", "You can’t log a mood for a day that hasn’t happened yet.");
  if (date < addDays(TODAY, -30)) throw new HttpError(400, "TOO_OLD", "Moods can be logged up to 30 days back.");
  if ("level" in body && !(Number.isInteger(body.level) && body.level >= 1 && body.level <= 5)) throw bad("Pick a mood");
  if ((body.tags?.length ?? 0) > 5) throw bad("Pick up to 5");
  if ((body.note?.length ?? 0) > 200) throw bad("Use up to 200 characters");
}
function compareMood(a, b) {
  const base = { withAverage: mood2(a), withDays: a.length, withoutAverage: mood2(b), withoutDays: b.length };
  if (a.length < 7 || b.length < 7) return { ...base, result: "waiting" };
  const va = (xs) => { const m = mean(xs); return xs.reduce((t, x) => t + (x - m) ** 2, 0) / (xs.length - 1); };
  const gap = Math.abs(mean(a) - mean(b)) + 1e-9;
  return { ...base, result: gap >= 0.3 && gap >= 2.5 * Math.sqrt(va(a) / a.length + va(b) / b.length) ? "clear" : "unclear" };
}
function moodStatsFor(u, rangeDays) {
  const moods = dayMoods(u), all = [...moods], first = addDays(TODAY, -(rangeDays - 1)), from = addDays(TODAY, -90);
  const between = (a, b) => all.filter(([d]) => d >= a && d <= b);
  const days = []; for (let d = first; d <= TODAY; d = addDays(d, 1)) days.push({ date: d, mood: moods.has(d) ? Math.round(moods.get(d) * 100) / 100 : null });
  const firstDate = all.map(([d]) => d).sort()[0] ?? null, inRange = between(first, TODAY).map(([, m]) => m), finished = between(from, addDays(TODAY, -1)), recent = between(addDays(from, 1), TODAY);
  const order = { clear: 0, unclear: 1, waiting: 2 }, gap = (c) => Math.abs((c.withAverage ?? 0) - (c.withoutAverage ?? 0));
  const habits = u.habits.map((h) => {
    const sk = skipsOf(h), done = [], missed = [], start = isBreak(h) ? h.cleanSince : h.created;
    for (const [d, m] of finished) { if (d < start) continue; if (h.dates.has(d)) done.push(m); else if (dueOn(h.schedule, d, h.dates, sk)) missed.push(m); }
    return { id: h.id, name: h.name, icon: h.icon ?? null, color: h.color ?? null, kind: isBreak(h) ? "break" : "build", ...compareMood(done, missed) };
  }).sort((a, b) => order[a.result] - order[b.result] || (a.result === "clear" ? gap(b) - gap(a) : 0));
  let sleep = null;
  if (proOf(u)) {
    const { goalMinutes } = sleepGoal(u), slept = new Map(); for (const e of sleepOf(u).entries) slept.set(e.date, (slept.get(e.date) ?? 0) + e.minutes);
    const nights = recent.filter(([d]) => slept.has(d)), side = (full) => nights.filter(([d]) => slept.get(d) >= goalMinutes === full).map(([, m]) => m);
    if (nights.length) sleep = { goalMinutes, ...compareMood(side(true), side(false)) };
  }
  const tags = new Map(); for (const e of moodsOf(u)) if (e.date > from) for (const t of e.tags) (tags.get(t) ?? tags.set(t, []).get(t)).push(e.level);
  return { pro: proOf(u), rangeDays, days, average: mood2(inRange), previousAverage: mood2(between(addDays(first, -rangeDays), addDays(first, -1)).map(([, m]) => m)), loggedDays: inRange.length, possibleDays: firstDate ? days.filter((d) => d.date >= firstDate).length : 0,
    byWeekday: firstDate && firstDate <= addDays(TODAY, -27) ? [0, 1, 2, 3, 4, 5, 6].map((w) => mood2(recent.filter(([d]) => weekday(d) === w).map(([, m]) => m))) : null,
    tags: [...tags].filter(([, xs]) => xs.length >= 3).map(([tag, xs]) => ({ tag, average: mood2(xs), times: xs.length })).sort((a, b) => b.average - a.average || b.times - a.times), habits, sleep };
}
/**
 * Test control: `days` days of moods (default 100) that go up with some of the habits in seedHabits, the same every run. Run it after
 * the habits and sleep seeds.
 */
function seedMood(u, { days = 100, low = false } = {}) {
  let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lift = { h3: 0.9, h4: 0.55, h8: 0.75 }, slept = new Map(); for (const e of sleepOf(u).entries) slept.set(e.date, (slept.get(e.date) ?? 0) + e.minutes);
  const push = (date, level, tags, note, time) => moodsOf(u).push({ id: `md${S.nextId++}`, date, level, tags, note, time });
  u.moods = [];
  for (let i = days - 1; i >= 1; i--) {
    const date = addDays(TODAY, -i);
    if (rnd() < 0.08 && !low) continue; // a day with nothing logged
    let m = 2.55 + (rnd() + rnd() - 1) * 1.3 + ([0, 6].includes(weekday(date)) ? 0.3 : 0) + (slept.has(date) ? (slept.get(date) >= 480 ? 0.35 : -0.35) : 0);
    for (const h of u.habits) if (h.dates.has(date)) m += lift[h.id] ?? 0;
    const level = low ? 1 + (i % 2) : Math.max(1, Math.min(5, Math.round(m)));
    const good = ["friends", "family", "exercise"], hard = ["work", "money", "sleep"];
    push(date, level, rnd() < 0.55 ? [(level >= 4 ? good : level <= 2 ? hard : [...good, ...hard])[Math.floor(rnd() * (level === 3 ? 6 : 3))]] : [], null, "09:10");
    if (!low && rnd() < 0.4) push(date, Math.max(1, Math.min(5, level + (rnd() < 0.5 ? 1 : -1))), [], null, "20:30");
  }
}

// a custom schedule starts today unless it says otherwise
const withStart = (sc) => (sc?.type === "custom" ? { type: "custom", repeat: { ...sc.repeat, start: sc.repeat.start ?? TODAY } } : sc);

// ---------- tasks (mirror loop-server/src/services/tasks.ts) ----------
const tasksOf = (u) => (u.tasks ??= []);
const ticksOf = (u) => (u.taskDones ??= []);
function taskDto(u, t) {
  const last = ticksOf(u).filter((d) => d.taskId === t.id).at(-1);
  return { id: t.id, title: t.title, date: t.date, time: t.date ? t.time : null, repeat: t.repeat, repeatLabel: t.repeat ? describeTaskRepeat(t.repeat) : null, done: !!t.doneAt, lastDoneOn: last?.doneOn ?? null, doneCount: t.doneCount, createdAt: t.createdAt };
}
const byDue = (a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || (a.time ?? "99").localeCompare(b.time ?? "99") || a.createdAt.localeCompare(b.createdAt);
function afterTick(t) {
  const rep = t.repeat;
  if (!rep || !t.date) return null;
  if (rep.ends.type === "after" && t.doneCount + 1 >= rep.ends.count) return null;
  const next = rep.fromDone ? addUnits(TODAY, rep.rule.every, rep.rule.unit) : nextOn(rep.rule, addDays(t.date > TODAY ? t.date : TODAY, 1));
  if (!next || (rep.ends.type === "on" && next > rep.ends.date)) return null;
  return next;
}
function taskRepeatFrom(rep, date) {
  if (!rep) return null;
  if (!date) throw bad("Pick a date for a repeating to-do");
  return { rule: { ...rep.rule, start: rep.rule.start ?? date }, ends: rep.ends ?? { type: "never" }, fromDone: !!rep.fromDone };
}
const tickDto = (u, d) => { const t = tasksOf(u).find((x) => x.id === d.taskId); return { id: d.id, taskId: d.taskId, title: t?.title ?? "", doneOn: d.doneOn, due: d.due, repeating: !!t?.repeat }; };
function seedTasks(u) {
  const mk = (title, date, time, repeat, created = "2026-11-01T00:00:00.000Z") => tasksOf(u).push({ id: `t${S.nextId++}`, title, date, time, repeat, doneCount: 0, doneAt: null, createdAt: created });
  const rule = (r) => ({ rule: { start: r.start, ...r }, ends: { type: "never" }, fromDone: false });
  mk("Pay electricity bill", addDays(TODAY, -2), null, rule({ unit: "month", every: 1, start: addDays(TODAY, -2) }));
  mk("Water the plants", TODAY, "09:00", { ...rule({ unit: "day", every: 3, start: TODAY }), fromDone: true });
  mk("Call Mum", TODAY, null, rule({ unit: "week", every: 1, start: TODAY, weekdays: [weekday(TODAY)] }));
  mk("Renew passport", addDays(TODAY, 2), null, null);
  mk("Team standup notes", addDays(TODAY, 1), "10:00", rule({ unit: "week", every: 1, start: addDays(TODAY, 1), weekdays: [1, 2, 3, 4, 5] }));
  mk("Mum’s birthday", addDays(TODAY, 44), null, rule({ unit: "year", every: 1, start: addDays(TODAY, 44) }));
  mk("Car service", addDays(TODAY, 54), null, rule({ unit: "month", every: 6, start: addDays(TODAY, 54) }));
  mk("Rent", "2026-11-30", null, rule({ unit: "month", every: 1, start: "2026-10-31", monthly: { kind: "last" } }));
  mk("Sort out old photos", null, null, null);
  const done = { id: `t${S.nextId++}`, title: "Pick up dry cleaning", date: TODAY, time: null, repeat: null, doneCount: 1, doneAt: new Date().toISOString(), createdAt: "2026-11-02T00:00:00.000Z" };
  tasksOf(u).push(done); ticksOf(u).push({ id: `d${S.nextId++}`, taskId: done.id, doneOn: TODAY, due: TODAY });
  const recyc = { id: `t${S.nextId++}`, title: "Take out recycling", date: addDays(TODAY, 14), time: null, repeat: rule({ unit: "week", every: 2, start: TODAY, weekdays: [weekday(TODAY)] }), doneCount: 1, doneAt: null, createdAt: "2026-11-03T00:00:00.000Z" };
  tasksOf(u).push(recyc); ticksOf(u).push({ id: `d${S.nextId++}`, taskId: recyc.id, doneOn: TODAY, due: TODAY });
  const old = { id: `t${S.nextId++}`, title: "Book dentist", date: addDays(TODAY, -3), time: null, repeat: null, doneCount: 1, doneAt: new Date().toISOString(), createdAt: "2026-11-04T00:00:00.000Z" };
  tasksOf(u).push(old); ticksOf(u).push({ id: `d${S.nextId++}`, taskId: old.id, doneOn: addDays(TODAY, -2), due: addDays(TODAY, -3) });
}

async function taskRoute(m, path, q, body, user) {
  let r;
  if (path === "/api/v1/tasks" && m === "GET") {
    const all = tasksOf(user).map((t) => taskDto(user, t));
    return [200, { today: TODAY, open: all.filter((t) => !t.done).sort(byDue), doneToday: all.filter((t) => t.lastDoneOn === TODAY).sort(byDue) }];
  }
  if (path === "/api/v1/tasks/done" && m === "GET") return [200, { today: TODAY, done: ticksOf(user).filter((d) => d.doneOn >= addDays(TODAY, -30)).slice().reverse().map((d) => tickDto(user, d)) }];
  if (path === "/api/v1/tasks/day" && m === "GET") {
    const date = q.get("date") ?? TODAY;
    return [200, { date, done: ticksOf(user).filter((d) => d.doneOn === date).map((d) => tickDto(user, d)), due: tasksOf(user).filter((t) => !t.doneAt && t.date === date).map((t) => taskDto(user, t)) }];
  }
  if (path === "/api/v1/tasks" && m === "POST") {
    const title = (body.title ?? "").trim();
    if (!title) throw bad("Give the to-do a name");
    if (body.time && !body.date) throw bad("Pick a date to set a time");
    const t = { id: `t${S.nextId++}`, title, date: body.date ?? null, time: body.date ? body.time ?? null : null, repeat: taskRepeatFrom(body.repeat, body.date), doneCount: 0, doneAt: null, createdAt: new Date().toISOString() };
    tasksOf(user).push(t);
    return [201, taskDto(user, t)];
  }
  if ((r = /^\/api\/v1\/tasks\/([^/]+)(\/done)?$/.exec(path))) {
    const t = tasksOf(user).find((x) => x.id === r[1]);
    if (!t) throw new HttpError(404, "NOT_FOUND", "To-do not found");
    if (!r[2] && m === "PATCH") {
      if ("title" in body) t.title = body.title.trim();
      if ("date" in body) t.date = body.date;
      if ("time" in body) t.time = body.time;
      if (!t.date) { t.time = null; t.repeat = null; }
      if ("repeat" in body) t.repeat = taskRepeatFrom(body.repeat, t.date);
      return [200, taskDto(user, t)];
    }
    if (!r[2] && m === "DELETE") { user.tasks = tasksOf(user).filter((x) => x !== t); user.taskDones = ticksOf(user).filter((d) => d.taskId !== t.id); return [204]; }
    if (r[2] && m === "POST") {
      if (t.doneAt) throw new HttpError(409, "ALREADY_DONE", "This to-do is already done.");
      const next = afterTick(t);
      ticksOf(user).push({ id: `d${S.nextId++}`, taskId: t.id, doneOn: TODAY, due: t.date });
      t.doneCount++;
      if (next) t.date = next; else t.doneAt = new Date().toISOString();
      return [200, taskDto(user, t)];
    }
    if (r[2] && m === "DELETE") {
      const ticks = ticksOf(user), i = ticks.map((d) => d.taskId).lastIndexOf(t.id);
      if (i < 0) throw bad("This to-do hasn’t been done yet");
      const [last] = ticks.splice(i, 1);
      t.date = last.due ?? t.date; t.doneAt = null; t.doneCount = Math.max(0, t.doneCount - 1);
      return [200, taskDto(user, t)];
    }
  }
  return null;
}

// ---------- routes ----------
// ---------- money (mirrors loop-server src/services/money.ts, simplified: no habit link, no movers) ----------
const MONEY_BUILTINS = [
  ["Expense", "food", "Food and dining", "utensils", "orange", ["Restaurants", "Coffee and snacks", "Food delivery"]],
  ["Expense", "groceries", "Groceries", "shopping-basket", "green", ["Vegetables and fruit", "Online grocery"]],
  ["Expense", "transport", "Transport", "bus", "blue", ["Metro and bus", "Cab and auto"]],
  ["Expense", "housing", "Rent and housing", "home", "indigo", ["Rent", "Maintenance"]],
  ["Expense", "shopping", "Shopping", "shopping-bag", "pink", ["Clothes", "Electronics"]],
  ["Expense", "other", "Other", "circle-dot", "slate", []],
  ["Income", "salary", "Salary", "briefcase", "green", ["Base pay", "Bonus"]],
  ["Income", "freelance", "Freelance", "laptop", "teal", []],
  ["Income", "other-in", "Other income", "circle-dot", "slate", []],
].map(([kind, key, name, icon, color, subs]) => ({ kind, key, name, icon, color, subs: subs.map((s) => ({ key: `${key}.${s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`, name: s })) }));
const moneyOf = (u) => (u.money ??= { currency: null, own: [], hidden: new Set(), entries: [], repeats: [], budgets: new Map(), goals: [] });
const currencyOfUser = (u) => moneyOf(u).currency ?? "INR";
function moneyTree(u) {
  const mo = moneyOf(u);
  const tree = MONEY_BUILTINS.map((c) => ({ key: c.key, kind: c.kind, name: c.name, icon: c.icon, color: c.color, builtin: true, hidden: mo.hidden.has(c.key), subcategories: c.subs.map((s) => ({ key: s.key, name: s.name, builtin: true, hidden: mo.hidden.has(s.key) })) }));
  for (const c of mo.own.filter((x) => !x.parent)) tree.push({ key: c.id, kind: c.kind, name: c.name, icon: c.icon ?? "circle-dot", color: c.color ?? "slate", builtin: false, hidden: c.hidden, subcategories: [] });
  for (const s of mo.own.filter((x) => x.parent)) tree.find((c) => c.key === s.parent)?.subcategories.push({ key: s.id, name: s.name, builtin: false, hidden: s.hidden });
  return tree;
}
const repeatLabelOf = (r) => describeRule(r.repeat.rule);
const endsLabelOf = (r) => (r.repeat.ends.type === "after" ? `${Math.max(0, r.repeat.ends.count - r.count)} of ${r.repeat.ends.count} left` : r.repeat.ends.type === "on" ? `Until ${r.repeat.ends.date}` : null);
const repeatDto = (r) => ({ id: r.id, kind: r.kind, amount: r.amount, category: r.category, subcategory: r.subcategory, paidWith: r.paidWith, note: r.note, repeat: r.repeat, repeatLabel: repeatLabelOf(r), endsLabel: endsLabelOf(r), nextDate: r.nextDate, count: r.count });
const repeatEnded = (r, d) => (r.repeat.ends.type === "after" && r.count >= r.repeat.ends.count) || (r.repeat.ends.type === "on" && d > r.repeat.ends.date);
function repeatNext(r, after) {
  const rule = r.repeat.rule;
  for (let i = 0, d = rule.start; i < 5000; i++, d = addUnits(rule.start, i * rule.every, rule.unit)) if (d > after) return d;
  return null;
}
function moneyCatchUp(u) {
  const mo = moneyOf(u);
  for (const r of mo.repeats) {
    while (r.nextDate && r.nextDate <= TODAY && !repeatEnded(r, r.nextDate)) {
      mo.entries.push({ id: `me${S.nextId++}`, kind: r.kind, amount: r.amount, category: r.category, subcategory: r.subcategory, date: r.nextDate, paidWith: r.paidWith, note: r.note, repeatId: r.id, createdAt: new Date().toISOString() });
      r.count++;
      r.nextDate = repeatNext(r, r.nextDate);
    }
    if (r.nextDate && repeatEnded(r, r.nextDate)) r.nextDate = null;
  }
}
const moneyMetaOf = (u) => ({ currency: currencyOfUser(u), customCurrency: moneyOf(u).currency, currencies: ["INR", "USD", "GBP", "CAD", "AUD", "EUR", "NZD", "SGD", "ZAR"], pro: proOf(u), categories: moneyTree(u), budgets: [...moneyOf(u).budgets].map(([category, amount]) => ({ category, amount })), repeats: moneyOf(u).repeats.map(repeatDto), limits: { maxEntriesPerDay: 200, maxOwnCategories: 30, maxOwnSubcategories: 20, maxRepeats: 50 } });
const sumOf = (xs) => xs.reduce((s, e) => s + e.amount, 0);
const rateOf = (inc, sp) => (inc > 0 ? Math.round(((inc - sp) / inc) * 100) : null);
function totalsBy(xs) {
  const total = sumOf(xs) || 1;
  const map = new Map();
  for (const e of xs) { const c = map.get(e.category) ?? { key: e.category, amount: 0, subs: new Map() }; c.amount += e.amount; c.subs.set(e.subcategory, (c.subs.get(e.subcategory) ?? 0) + e.amount); map.set(e.category, c); }
  return [...map.values()].sort((a, b) => b.amount - a.amount).map((c) => ({ key: c.key, amount: c.amount, percent: Math.round((c.amount / total) * 100), subcategories: [...c.subs.keys()].every((k) => k === null) ? [] : [...c.subs].map(([key, amount]) => ({ key, amount })).sort((a, b) => b.amount - a.amount) }));
}
function moneyMonth(u, month) {
  moneyCatchUp(u);
  const mo = moneyOf(u);
  const [y, mm] = parts(`${month}-01`);
  const last = `${month}-${String(dim(y, mm)).padStart(2, "0")}`;
  const inMonth = mo.entries.filter((e) => e.date.startsWith(month) && e.date <= TODAY).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const exp = inMonth.filter((e) => e.kind === "Expense"), inc = inMonth.filter((e) => e.kind === "Income");
  const prevMonth = addUnits(`${month}-01`, -1, "month").slice(0, 7);
  const prev = mo.entries.filter((e) => e.date.startsWith(prevMonth));
  const spent = sumOf(exp), income = sumOf(inc);
  const days = [];
  for (let d = `${month}-01`; d <= last; d = addDays(d, 1)) days.push({ date: d, spent: sumOf(exp.filter((e) => e.date === d)), earned: sumOf(inc.filter((e) => e.date === d)) });
  const budgets = [...mo.budgets].map(([category, amount]) => { const s = category === "all" ? spent : sumOf(exp.filter((e) => e.category === category)); const percent = Math.round((s / amount) * 100); return { category, amount, spent: s, percent, level: percent >= 100 ? "over" : percent >= 80 ? "warn" : "ok" }; });
  const overall = mo.budgets.get("all");
  const inProgress = month === TODAY.slice(0, 7);
  const daysLeft = inProgress ? daysBetween(TODAY, last) + 1 : 0;
  const comingUp = mo.repeats.filter((r) => r.nextDate && r.nextDate <= addDays(TODAY, 30)).map((r) => ({ repeatId: r.id, date: r.nextDate, kind: r.kind, amount: r.amount, category: r.category, subcategory: r.subcategory, note: r.note, repeatLabel: repeatLabelOf(r), endsLabel: endsLabelOf(r) })).sort((a, b) => a.date.localeCompare(b.date));
  const first = mo.entries.map((e) => e.date).sort()[0];
  const prevSoFar = inProgress ? prev.filter((e) => e.date.slice(8) <= TODAY.slice(8)) : prev;
  const prevSpent = sumOf(prev.filter((e) => e.kind === "Expense")), prevIncome = sumOf(prev.filter((e) => e.kind === "Income"));
  return {
    today: TODAY, currency: currencyOfUser(u), month, income, spent, left: income - spent, savingsRate: rateOf(income, spent),
    carried: carriedInto(u, month), leftOut: mo.fresh && inProgress ? Math.min(0, balanceBefore(u, month)) : 0,
    previous: { income: prevIncome, spent: prevSpent, incomeSoFar: sumOf(prevSoFar.filter((e) => e.kind === "Income")), spentSoFar: sumOf(prevSoFar.filter((e) => e.kind === "Expense")), savingsRate: rateOf(prevIncome, prevSpent), hasData: prev.length > 0 },
    averagePerDay: Math.round(spent / (inProgress ? Number(TODAY.slice(8)) : days.length)),
    expenseCategories: totalsBy(exp), incomeCategories: totalsBy(inc), days, budgets,
    pace: overall && inProgress && overall > spent ? { left: overall - spent, daysLeft, perDay: Math.floor((overall - spent) / daysLeft) } : null,
    firstMonth: first ? first.slice(0, 7) : null, entries: inMonth, comingUp, goals: goalsMonth(u, month, income - spent),
  };
}
function moneyToday(u) {
  moneyCatchUp(u);
  const mo = moneyOf(u);
  const spentMonth = sumOf(mo.entries.filter((e) => e.kind === "Expense" && e.date.startsWith(TODAY.slice(0, 7)) && e.date <= TODAY));
  const overall = mo.budgets.get("all");
  return { today: TODAY, currency: currencyOfUser(u), started: mo.entries.length > 0, spentToday: sumOf(mo.entries.filter((e) => e.kind === "Expense" && e.date === TODAY)), earnedToday: sumOf(mo.entries.filter((e) => e.kind === "Income" && e.date === TODAY)), spentMonth, budget: overall ? { amount: overall, left: overall - spentMonth, percent: Math.round((spentMonth / overall) * 100) } : null, goal: goalToday(u) };
}
function moneyStatsOf(u, range) {
  if (range > 90 && !proOf(u)) throw new HttpError(402, "PRO_REQUIRED", "A year of money needs Loop Plus.");
  moneyCatchUp(u);
  const mo = moneyOf(u);
  const from = addDays(TODAY, -(range - 1));
  const cur = mo.entries.filter((e) => e.date >= from && e.date <= TODAY);
  const exp = cur.filter((e) => e.kind === "Expense"), inc = cur.filter((e) => e.kind === "Income");
  const spent = sumOf(exp), income = sumOf(inc);
  const step = range <= 30 ? 1 : range <= 90 ? 7 : 30;
  const buckets = [];
  for (let end = TODAY; end >= from; end = addDays(end, -step)) { const s = addDays(end, -(step - 1)) < from ? from : addDays(end, -(step - 1)); buckets.unshift({ from: s, to: end, spent: sumOf(exp.filter((e) => e.date >= s && e.date <= end)), earned: sumOf(inc.filter((e) => e.date >= s && e.date <= end)) }); }
  const byWeekday = [0, 1, 2, 3, 4, 5, 6].map((w) => { const n = buckets.length && step === 1 ? buckets.filter((b) => weekday(b.from) === w).length : Math.max(1, Math.round(range / 7)); return n ? Math.round(sumOf(exp.filter((e) => weekday(e.date) === w)) / n) : null; });
  return {
    pro: proOf(u), currency: currencyOfUser(u), started: mo.entries.length > 0, categories: moneyTree(u), rangeDays: range, from, to: TODAY,
    income, spent, saved: income - spent, savingsRate: rateOf(income, spent), previous: null, entryCount: cur.length, averagePerDay: Math.round(spent / range),
    bucket: step === 1 ? "day" : step === 7 ? "week" : "month", buckets, topCategories: totalsBy(exp).slice(0, 5).map((c) => ({ ...c, previous: null })), movers: [], byWeekday,
    largest: [...exp].sort((a, b) => b.amount - a.amount).slice(0, 5).map((e) => ({ date: e.date, amount: e.amount, category: e.category, subcategory: e.subcategory, note: e.note })), habits: null, goals: goalsRange(u, from),
  };
}
function checkMoneyCategory(u, kind, category, subcategory) {
  const c = moneyTree(u).find((x) => x.key === category);
  if (!c || c.kind !== kind) throw bad("Pick a category for this kind of entry");
  if (subcategory && !c.subcategories.some((s) => s.key === subcategory)) throw bad("That subcategory isn’t under this category");
}
function moneyEntryFrom(u, b, old = {}) {
  const e = { ...old, ...b };
  if (!Number.isInteger(e.amount) || e.amount < 1 || e.amount > 1e9) throw bad("Enter an amount");
  if (e.date > TODAY) throw bad("Entries can’t be in the future");
  checkMoneyCategory(u, e.kind, e.category, e.subcategory ?? null);
  return { id: old.id ?? `me${S.nextId++}`, kind: e.kind, amount: e.amount, category: e.category, subcategory: e.subcategory ?? null, date: e.date ?? TODAY, paidWith: e.kind === "Income" ? null : (e.paidWith ?? null), note: e.note?.trim() || null, repeatId: old.repeatId ?? null, createdAt: old.createdAt ?? new Date().toISOString() };
}
function moneyRoute(m, path, q, body, u) {
  const mo = moneyOf(u);
  let r;
  if (path === "/api/v1/money/meta" && m === "GET") { moneyCatchUp(u); return [200, moneyMetaOf(u)]; }
  if (path === "/api/v1/money/month" && m === "GET") return [200, moneyMonth(u, q.get("month") ?? TODAY.slice(0, 7))];
  if (path === "/api/v1/money/start-from-zero" && m === "PUT") { mo.fresh = body.on; return [200, moneyMonth(u, TODAY.slice(0, 7))]; }
  if (path === "/api/v1/money/today" && m === "GET") return [200, moneyToday(u)];
  if (path === "/api/v1/money/currency" && m === "PUT") { mo.currency = body.currency ?? null; return [200, moneyMetaOf(u)]; }
  if (path === "/api/v1/money/budgets" && m === "PUT") { if (body.amount == null) mo.budgets.delete(body.category); else mo.budgets.set(body.category, body.amount); return [200, moneyMetaOf(u)]; }
  if (path === "/api/v1/money/entries" && m === "POST") { const e = moneyEntryFrom(u, body); mo.entries.push(e); return [201, e]; }
  if ((r = /^\/api\/v1\/money\/entries\/([^/]+)$/.exec(path))) {
    const e = mo.entries.find((x) => x.id === r[1]);
    if (!e) throw new HttpError(404, "NOT_FOUND", "Entry not found");
    if (m === "PATCH") { Object.assign(e, moneyEntryFrom(u, body, e)); return [200, e]; }
    if (m === "DELETE") { mo.entries = mo.entries.filter((x) => x !== e); return [200, e]; }
  }
  if (path === "/api/v1/money/repeats" && m === "POST") {
    checkMoneyCategory(u, body.kind, body.category, body.subcategory ?? null);
    const rep = { id: `mr${S.nextId++}`, kind: body.kind, amount: body.amount, category: body.category, subcategory: body.subcategory ?? null, paidWith: body.kind === "Income" ? null : (body.paidWith ?? null), note: body.note?.trim() || null, repeat: { rule: body.repeat.rule, ends: body.repeat.ends ?? { type: "never" } }, nextDate: body.repeat.rule.start, count: 0 };
    mo.repeats.push(rep); moneyCatchUp(u); return [201, repeatDto(rep)];
  }
  if ((r = /^\/api\/v1\/money\/repeats\/([^/]+)$/.exec(path))) {
    const rep = mo.repeats.find((x) => x.id === r[1]);
    if (!rep) throw new HttpError(404, "NOT_FOUND", "Repeating entry not found");
    if (m === "DELETE") { mo.repeats = mo.repeats.filter((x) => x !== rep); return [200, { ok: true }]; }
    if (m === "PATCH") { for (const k of ["amount", "category", "subcategory", "paidWith", "note"]) if (k in body) rep[k] = body[k]; if (body.repeat) { rep.repeat = { rule: body.repeat.rule, ends: body.repeat.ends ?? { type: "never" } }; rep.nextDate = repeatNext(rep, addDays(TODAY, -1)); } return [200, repeatDto(rep)]; }
  }
  if (path === "/api/v1/money/categories" && m === "POST") {
    const parent = body.parent ? moneyTree(u).find((c) => c.key === body.parent) : null;
    if (body.parent && !parent) throw bad("Pick a category");
    const c = { id: `6b${String(S.nextId++).padStart(22, "0")}`, kind: parent?.kind ?? body.kind, parent: body.parent ?? null, name: body.name.trim(), icon: body.icon ?? null, color: body.color ?? null, hidden: false };
    mo.own.push(c); return [201, moneyMetaOf(u)];
  }
  if ((r = /^\/api\/v1\/money\/categories\/([^/]+)$/.exec(path))) {
    const key = decodeURIComponent(r[1]);
    const own = mo.own.find((x) => x.id === key);
    if (m === "PATCH") {
      if (own) { for (const k of ["name", "icon", "color", "hidden"]) if (k in body) own[k] = body[k]; }
      else if ("name" in body) throw bad("Built-in categories can only be hidden");
      else if (body.hidden) mo.hidden.add(key); else mo.hidden.delete(key);
      return [200, moneyMetaOf(u)];
    }
    if (m === "DELETE" && own) {
      const to = own.parent ?? (own.kind === "Income" ? "other-in" : "other");
      for (const e of mo.entries) { if (e.subcategory === key) e.subcategory = null; if (e.category === key) { e.category = to; e.subcategory = null; } }
      mo.own = mo.own.filter((x) => x !== own && x.parent !== key); mo.budgets.delete(key);
      return [200, moneyMetaOf(u)];
    }
  }
  if (path.startsWith("/api/v1/money/goals")) return goalRoute(m, path, body, u);
  if (path === "/api/v1/analytics/money" && m === "GET") return [200, moneyStatsOf(u, Number(q.get("range") ?? 30))];
  return null;
}
// ---------- savings goals (mirrors loop-server src/services/savings.ts; the rules are tested there, these are close enough to draw) ----------
const savedIn = (g) => sumOf(g.moves);
function goalCatchUp(u) {
  for (const g of moneyOf(u).goals) {
    const s = g.schedule;
    while (s?.next && !g.finished && s.next <= TODAY && savedIn(g) < g.target) {
      g.moves.push({ id: `sm${S.nextId++}`, amount: Math.min(s.amount, g.target - savedIn(g)), kind: "Auto", date: s.next, note: null, createdAt: new Date().toISOString() });
      s.next = nextOn(s.rule, addDays(s.next, 1));
    }
    if (s) s.next = savedIn(g) >= g.target || g.finished ? null : (s.next ?? nextOn(s.rule, addDays(TODAY, 1)));
  }
}
function goalStatusOf(g) {
  const saved = savedIn(g), toGo = Math.max(0, g.target - saved), s = g.schedule;
  const base = { saved, percent: Math.min(100, Math.floor((saved * 100) / g.target)), toGo, extra: Math.max(0, saved - g.target), finishOn: null, perMonth: null, needEach: null, needPerMonth: null };
  if (!toGo) return { ...base, pace: "reached" };
  if (s?.next) {
    let have = saved, before = 0;
    for (let d = s.next, i = 0; i < 400 && (have < g.target || (g.date && d <= g.date)); i++, d = nextOn(s.rule, addDays(d, 1))) {
      if (g.date && d <= g.date) before++;
      if (have < g.target) { have += s.amount; if (have >= g.target) base.finishOn = d; }
    }
    base.perMonth = s.rule.unit === "month" ? s.amount : Math.round((s.amount * 52) / 12);
    if (before) base.needEach = Math.ceil(toGo / before / 100) * 100;
  }
  if (g.date && g.date > TODAY) base.needPerMonth = base.needEach ?? Math.min(toGo, Math.ceil(toGo / Math.max(1, daysBetween(TODAY, g.date) / 30.44) / 100) * 100);
  return { ...base, pace: !g.date ? "noDate" : g.date < TODAY ? "late" : !base.finishOn ? "unknown" : base.finishOn <= g.date ? "onTrack" : "behind" };
}
const goalDays = (g) => { let saved = 0; const by = new Map(); for (const m of [...g.moves].sort((a, b) => a.date.localeCompare(b.date))) by.set(m.date, (saved += m.amount)); return [...by].map(([date, n]) => ({ date, saved: n })); };
const goalDto = (g) => ({ id: g.id, name: g.name, icon: g.icon, color: g.color, target: g.target, date: g.date, schedule: g.schedule && { ...g.schedule, label: describeRule(g.schedule.rule) }, startedOn: g.startedOn, reachedOn: goalDays(g).find((d) => d.saved >= g.target)?.date ?? null, finished: g.finished, createdAt: g.createdAt, status: goalStatusOf(g) });
const goalRank = (g) => (g.status.pace === "reached" ? 2 : g.date ? 0 : 1);
const openGoals = (u) => { goalCatchUp(u); return moneyOf(u).goals.filter((g) => !g.finished).map(goalDto).sort((a, b) => goalRank(a) - goalRank(b) || (a.date ?? "").localeCompare(b.date ?? "") || a.createdAt.localeCompare(b.createdAt)); };
/** What carries into a month: the balance before it, or 0 when this month was started from 0. */
const carriedInto = (u, month) => (moneyOf(u).fresh && month === TODAY.slice(0, 7) ? Math.max(0, balanceBefore(u, month)) : balanceBefore(u, month));
/** What the months before left over, or below zero what they overspent. */
function balanceBefore(u, month) {
  const mo = moneyOf(u), before = (x) => x.date.slice(0, 7) < month;
  return sumOf(mo.entries.filter((e) => before(e) && e.kind === "Income")) - sumOf(mo.entries.filter((e) => before(e) && e.kind === "Expense")) - sumOf(mo.goals.flatMap((g) => g.moves).filter((m) => before(m) && m.kind !== "Opening"));
}
function goalsMonth(u, month, left) {
  goalCatchUp(u);
  const moves = moneyOf(u).goals.flatMap((g) => g.moves).filter((m) => m.date.startsWith(month) && m.kind !== "Opening");
  const setAside = sumOf(moves.filter((m) => m.kind !== "Finish")), released = -sumOf(moves.filter((m) => m.kind === "Finish")) || 0;
  return { setAside, released, free: carriedInto(u, month) + left - setAside + released };
}
function goalsRange(u, from) {
  goalCatchUp(u);
  const byGoal = moneyOf(u).goals.map((g) => ({ id: g.id, name: g.name, icon: g.icon, color: g.color, amount: sumOf(g.moves.filter((m) => m.date >= from && ["Manual", "Auto"].includes(m.kind))) })).filter((g) => g.amount).sort((a, b) => b.amount - a.amount);
  return { total: sumOf(byGoal), byGoal };
}
function goalToday(u) {
  const open = openGoals(u);
  const g = open.find((x) => x.date && x.status.pace !== "reached") ?? open.filter((x) => x.status.pace !== "reached").sort((a, b) => b.status.percent - a.status.percent)[0] ?? open[0];
  return g ? { id: g.id, name: g.name, icon: g.icon, color: g.color, percent: g.status.percent, toGo: g.status.toGo, pace: g.status.pace, others: open.length - 1 } : null;
}
const scheduleFrom = (s) => s && { amount: s.amount, rule: { ...s.rule, start: s.rule.start ?? TODAY }, next: nextOn({ ...s.rule, start: s.rule.start ?? TODAY }, TODAY) };
function goalRoute(m, path, body, u) {
  const mo = moneyOf(u);
  const move = (g, b) => ({ id: `sm${S.nextId++}`, amount: b.amount, kind: b.kind ?? "Manual", date: b.date ?? TODAY, note: b.note || null, createdAt: new Date().toISOString() });
  const answer = (g) => { goalCatchUp(u); return { today: TODAY, currency: currencyOfUser(u), goal: goalDto(g), moves: [...g.moves].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), days: goalDays(g) }; };
  const check = (g, change) => { if (g.finished) throw new HttpError(409, "FINISHED", "This goal is finished. Reopen it to change it."); if (savedIn(g) + change < 0) throw bad("There isn’t that much in this goal."); };
  let r;
  if (path === "/api/v1/money/goals" && m === "GET") {
    const goals = openGoals(u), entries = mo.entries.filter((e) => e.date.startsWith(TODAY.slice(0, 7)) && e.date <= TODAY);
    const income = sumOf(entries.filter((e) => e.kind === "Income")), left = income - sumOf(entries.filter((e) => e.kind === "Expense"));
    return [200, {
      today: TODAY, currency: currencyOfUser(u), saved: goals.reduce((a, g) => a + g.status.saved, 0), target: goals.reduce((a, g) => a + g.target, 0),
      month: { income, left, carried: carriedInto(u, TODAY.slice(0, 7)), ...goalsMonth(u, TODAY.slice(0, 7), left), tracked: entries.length > 0 || carriedInto(u, TODAY.slice(0, 7)) !== 0 }, goals, finished: mo.goals.filter((g) => g.finished).map(goalDto),
      next: goals.filter((g) => g.schedule?.next).map((g) => ({ goalId: g.id, name: g.name, date: g.schedule.next, amount: Math.min(g.schedule.amount, g.status.toGo), label: g.schedule.label })).sort((a, b) => a.date.localeCompare(b.date)), limits: { maxOpen: 20, max: 100 },
    }];
  }
  if (path === "/api/v1/money/goals" && m === "POST") {
    if (!body.name?.trim()) throw bad("Give it a name");
    const g = { id: `6c${String(S.nextId++).padStart(22, "0")}`, name: body.name.trim(), icon: body.icon, color: body.color, target: body.target, date: body.date ?? null, startedOn: TODAY, schedule: scheduleFrom(body.schedule) ?? null, finished: null, createdAt: new Date().toISOString(), moves: [] };
    if (body.alreadySaved) g.moves.push(move(g, { amount: body.alreadySaved, kind: "Opening" }));
    mo.goals.push(g); return [201, answer(g)];
  }
  if ((r = /^\/api\/v1\/money\/goals\/moves\/([^/]+)$/.exec(path))) {
    const g = mo.goals.find((x) => x.moves.some((v) => v.id === r[1])), v = g?.moves.find((x) => x.id === r[1]);
    if (!v) throw new HttpError(404, "NOT_FOUND", "Entry not found");
    if (m === "PATCH") { check(g, (body.amount ?? v.amount) - v.amount); Object.assign(v, body); return [200, answer(g)]; }
    if (m === "DELETE") { check(g, -v.amount); g.moves = g.moves.filter((x) => x !== v); return [200, v]; }
  }
  if ((r = /^\/api\/v1\/money\/goals\/([^/]+)(?:\/(moves|finish|reopen))?$/.exec(path))) {
    const g = mo.goals.find((x) => x.id === r[1]);
    if (!g) throw new HttpError(404, "NOT_FOUND", "Goal not found");
    if (!r[2] && m === "GET") return [200, answer(g)];
    if (!r[2] && m === "DELETE") { mo.goals = mo.goals.filter((x) => x !== g); return [204]; }
    if (!r[2] && m === "PATCH") {
      for (const k of ["name", "icon", "color", "target", "date"]) if (k in body) g[k] = body[k];
      if ("schedule" in body) g.schedule = !body.schedule ? null : g.schedule && JSON.stringify(g.schedule.rule) === JSON.stringify(body.schedule.rule) ? { ...g.schedule, amount: body.schedule.amount } : scheduleFrom(body.schedule);
      return [200, answer(g)];
    }
    if (r[2] === "moves" && m === "POST") { check(g, body.amount); g.moves.push(move(g, body)); return [201, answer(g)]; }
    if (r[2] === "finish" && m === "POST") {
      check(g, 0);
      const amount = savedIn(g);
      if (body.how === "bought") mo.entries.push(moneyEntryFrom(u, { kind: "Expense", amount: body.cost, category: body.category, subcategory: body.subcategory, date: TODAY, note: g.name }));
      if (amount) g.moves.push(move(g, { amount: -amount, kind: "Finish" }));
      g.finished = { on: TODAY, amount, cost: body.how === "bought" ? body.cost : null };
      return [200, answer(g)];
    }
    if (r[2] === "reopen" && m === "POST") { g.moves = g.moves.filter((x) => x.kind !== "Finish"); g.finished = null; return [200, answer(g)]; }
  }
  return null;
}
/** Test control: a goal on track, one behind, one without a date, one reached and one finished. */
function seedGoals(u) {
  const mo = moneyOf(u);
  const at = (n) => addUnits(`${TODAY.slice(0, 7)}-01`, n, "month");
  const add = (name, icon, color, target, date, amount, day, moves, finished = null) => mo.goals.push({
    id: `6c${String(S.nextId++).padStart(22, "0")}`, name, icon, color, target, date, startedOn: moves[0][0], finished, createdAt: `${moves[0][0]}T0${mo.goals.length}:00:00.000Z`,
    schedule: amount ? { amount, rule: { unit: "month", every: 1, start: at(-6), monthly: { kind: "days", days: [day] } }, next: nextOn({ unit: "month", every: 1, start: at(-6), monthly: { kind: "days", days: [day] } }, addDays(TODAY, 1)) } : null,
    moves: moves.map(([d, n, kind = "Manual", note = null]) => ({ id: `sm${S.nextId++}`, amount: n, kind, date: d, note, createdAt: `${d}T10:00:00.000Z` })),
  });
  add("Goa trip", "plane", "teal", 4_000_000, addDays(at(5), 14), 400_000, 1, [[addDays(at(-5), 14), 300_000, "Opening"], ...[-4, -3, -2, -1, 0].map((n) => [at(n), 400_000, "Auto"]), [addDays(at(-2), 11), 500_000, "Manual", "Bonus"], [addDays(at(-1), 19), -200_000, "Manual", "Train tickets"]]);
  add("New laptop", "laptop", "blue", 8_000_000, addDays(at(4), -1), 500_000, 5, [[at(-5), 1_900_000, "Opening"], ...[-4, -3, -2, -1, 0].map((n) => [addDays(at(n), 4), 500_000, "Auto"])]);
  add("Emergency fund", "shield", "red", 15_000_000, null, 600_000, 1, [[at(-6), 2_100_000, "Opening"], ...[-6, -5, -4, -3, -2, -1, 0].map((n) => [at(n), 600_000, "Auto"])]);
  add("Headphones", "headphones", "violet", 1_200_000, null, null, 1, [[at(-3), 1_000_000], [addDays(at(0), 4), 200_000]]);
  add("Bike service", "bike", "green", 650_000, null, null, 1, [[at(-6), 650_000], [addDays(at(-4), 10), -650_000, "Finish"]], { on: addDays(at(-4), 10), amount: 650_000, cost: 650_000 });
}
function seedMoney(u) {
  const mo = moneyOf(u);
  const add = (date, kind, amount, category, subcategory, note, paidWith = "UPI") => mo.entries.push({ id: `me${S.nextId++}`, kind, amount, category, subcategory, date, paidWith: kind === "Income" ? null : paidWith, note, repeatId: null, createdAt: `${date}T10:00:00.000Z` });
  const month = TODAY.slice(0, 7);
  add(`${month}-01`, "Income", 8_000_000, "salary", "salary.base-pay", "Salary");
  add(`${month}-01`, "Expense", 1_800_000, "housing", "housing.rent", "Rent", "Bank");
  add(addDays(TODAY, -3), "Expense", 64_000, "food", "food.restaurants", "Dinner out");
  add(addDays(TODAY, -2), "Expense", 120_000, "groceries", "groceries.online-grocery", "BigBasket order");
  add(addDays(TODAY, -1), "Expense", 25_000, "transport", "transport.cab-and-auto", "Auto", "Cash");
  add(TODAY, "Expense", 18_000, "food", "food.coffee-and-snacks", "Coffee");
  mo.budgets.set("all", 4_000_000);
  mo.budgets.set("food", 300_000);
}

// ---------- weekly review ----------
// The figures are fixed (the sums are tested in loop-server, tests/review.test.ts); the focus, "seen" and open tasks are live.
const THIS_WEEK = startOfWeek(TODAY), LAST_WEEK = addDays(THIS_WEEK, -7);
const reviewOf = (u) => (u.review ??= { seeded: false, focus: new Map(), seen: new Set() });
const EMPTY_REVIEW = { habits: null, sleep: null, water: null, mood: null, tasks: null, money: null, good: [], watch: [] };
/** Test control: last week and this week so far have figures, and two of last week's tasks are still open. */
function seedReview(u, { focus } = {}) {
  const r = reviewOf(u); r.seeded = true;
  if (focus) r.focus.set(LAST_WEEK, focus);
  for (const [title, n] of [["Book dentist", 4], ["Renew bike insurance", 6]]) tasksOf(u).push({ id: `t${S.nextId++}`, title, date: addDays(LAST_WEEK, n), time: null, repeat: null, doneCount: 0, doneAt: null, createdAt: "2026-11-01T00:00:00.000Z" });
}
function reviewFigures(u, week) {
  const day = (n) => addDays(week, n);
  const rows = (list) => list.map(([id, name, marks]) => { const days = [...marks].map((c) => (c === "x" ? "done" : c === "." ? "missed" : null)); return { id, name, icon: null, color: null, days, done: days.filter((d) => d === "done").length, counted: days.filter(Boolean).length }; });
  const openTasks = tasksOf(u).filter((t) => !t.doneAt && t.date && t.date >= week && t.date <= day(6) && t.date < TODAY).sort((a, b) => a.date.localeCompare(b.date)).map(({ id, title, date }) => ({ id, title, date }));
  if (week === THIS_WEEK) {
    const list = rows([["h1", "Wake up at 6:30", "xxxxxxx"], ["h3", "20-minute workout", "x x   x"], ["h4", "Meditate for 10 minutes", "xxxx.xx"]]);
    return { ...EMPTY_REVIEW, habits: { percent: 92, delta: 13, done: list.reduce((n, x) => n + x.done, 0), counted: list.reduce((n, x) => n + x.counted, 0), perfectDays: [0, 1, 2, 3, 5, 6].map(day), rows: list } };
  }
  const list = rows([["h1", "Wake up at 6:30", "xxxxx.x"], ["h4", "Meditate for 10 minutes", "xx..x.."], ["h5", "Read 20 pages", "xxxxxxx"], ["h3", "20-minute workout", "x x x  "], ["h7", "Write a journal entry", "xxxxx.x"], ["h6", "Two-hour deep work block", "xx.xx  "], ["h8", "No screens after 10 PM", ".xxxxxx"]]);
  const sleep = [430, 450, 400, 440, 485, 510, 495], water = [2600, 2500, 2100, 2700, 2500, 1800, 2200], spent = [62_000, 48_000, 91_000, 54_000, 115_000, 264_000, 108_000];
  const openCount = openTasks.length, doneNow = 2 - openCount;
  return {
    habits: { percent: 80, delta: 6, done: list.reduce((n, x) => n + x.done, 0), counted: list.reduce((n, x) => n + x.counted, 0), perfectDays: [day(1), day(4)], rows: list },
    sleep: { goalMinutes: 480, averageMinutes: 459, delta: 25, loggedDays: 7, goalMet: 3, days: sleep },
    water: { averageMl: 2340, delta: -120, countedDays: 7, goalMet: 4, days: water.map((totalMl) => ({ totalMl, targetMl: 2500 })) },
    mood: u.moodEnabled === false ? null : { average: 3.8, delta: 0.3, loggedDays: 6, days: [4, 3.5, null, 3, 4, 5, 3.5] },
    tasks: { done: 14, delta: 3, onTime: 10, late: 2, undated: 2, open: openTasks.slice(0, 5), openCount },
    money: { currency: currencyOfUser(u), spent: 742_000, income: 500_000, previousSpent: 865_000, days: spent, top: [{ key: "groceries", amount: 231_000 }, { key: "food", amount: 196_000 }, { key: "shopping", amount: 187_000 }, { key: "transport", amount: 76_000 }], otherAmount: 52_000 },
    good: [{ area: "habits", id: "h5", name: "Read 20 pages", done: 7, counted: 7, beforeDone: 4, beforeCounted: 7 }, { area: "sleep", averageMinutes: 459, change: 25, goalMinutes: 480 }, { area: "money", spent: 742_000, change: -123_000, percent: -14 }],
    watch: [{ area: "habits", id: "h4", name: "Meditate for 10 minutes", done: 3, counted: 7, beforeDone: 6, beforeCounted: 7 }, { area: "water", countedDays: 7, missed: [day(2), day(5), day(6)] }, ...(doneNow < 2 ? [{ area: "tasks", done: 14, open: openTasks.slice(0, 2).map(({ title, date }) => ({ title, date })), openCount }] : [])],
  };
}
function reviewRoute(m, path, q, body, u) {
  const saved = reviewOf(u);
  if (path === "/api/v1/review" && m === "GET") {
    const week = startOfWeek(q.get("week") ?? LAST_WEEK);
    if (week > THIS_WEEK) throw bad("That week hasn’t started yet");
    const hasData = saved.seeded && week >= LAST_WEEK, editable = week >= LAST_WEEK, forWeek = editable ? THIS_WEEK : week;
    return [200, {
      week, to: addDays(week, 6), current: week === THIS_WEEK, days: [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(week, n)), ...(hasData ? reviewFigures(u, week) : EMPTY_REVIEW), hasData,
      previousWeek: week > addDays(LAST_WEEK, -14) ? addDays(week, -7) : null, nextWeek: week < THIS_WEEK ? addDays(week, 7) : null,
      focus: { week: forWeek, editable, text: saved.focus.get(forWeek) ?? null, before: editable ? (saved.focus.get(LAST_WEEK) ?? null) : null },
    }];
  }
  if (path === "/api/v1/review/today" && m === "GET") {
    // the real API only sends the card on a week's first three days; here a seeded week is always one of them
    const f = saved.seeded && u.reviewOnToday !== false && !saved.seen.has(LAST_WEEK) ? reviewFigures(u, LAST_WEEK) : null, text = saved.focus.get(THIS_WEEK);
    return [200, {
      card: f && { week: LAST_WEEK, to: addDays(LAST_WEEK, 6), habits: { percent: f.habits.percent, delta: f.habits.delta }, sleep: { averageMinutes: f.sleep.averageMinutes, delta: f.sleep.delta }, tasks: { done: f.tasks.done, delta: f.tasks.delta } },
      focus: text ? { week: THIS_WEEK, text } : null,
    }];
  }
  const r = /^\/api\/v1\/review\/(\d{4}-\d{2}-\d{2})$/.exec(path);
  if (r && m === "PUT") {
    if (body.focus !== undefined && r[1] !== THIS_WEEK) throw bad("A new week has started. Refresh to set its focus.");
    if (body.seen && r[1] >= THIS_WEEK) throw bad("That week isn’t over yet");
    if (body.focus) saved.focus.set(r[1], body.focus.trim()); else if (body.focus === "") saved.focus.delete(r[1]);
    if (body.seen) saved.seen.add(r[1]);
    return [204];
  }
  return null;
}

async function route(req, res, url, user) {
  const { pathname: path, searchParams: q } = url;
  const m = req.method;
  const body = ["POST", "PATCH", "PUT", "DELETE"].includes(m) ? await readBody(req) : {};
  const habitById = (id) => { const h = (user?.habits ?? []).find((x) => x.id === id); if (!h) throw new HttpError(404, "NOT_FOUND", "Habit not found"); return h; };
  const need = () => { if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Please sign in"); return user; };
  let r;

  // --- test controls ---
  if (path === "/__test/reset") { S = fresh(); skewMs = 0; return [200, { ok: true }]; }
  if (path === "/__test/config") { if ("blockCookie" in body) S.blockCookie = !!body.blockCookie; if (body.failNext) S.failNext = body.failNext; return [200, { ok: true }]; }
  // body.userAgent: what that "device" reported, for the signed-in devices list
  if (path === "/__test/session") { const token = randomBytes(16).toString("hex"); S.sessions.set(token, "demo@loop.local"); meta(token, body.userAgent ?? null); return [200, { token }]; }

  // --- auth ---
  if (m === "POST" && path === "/api/v1/auth/register") {
    if (!EMAIL_RE.test(body.email ?? "")) throw bad("Enter a valid email");
    if ((body.password ?? "").length < 8) throw bad("Use at least 8 characters");
    const email = body.email.trim().toLowerCase();
    if (S.users.has(email)) throw new HttpError(409, "EMAIL_TAKEN", "An account with that email already exists");
    const u = { habits: [], id: `u${S.users.size + 1}`, email, password: body.password, name: body.name || null, emailVerified: false, pendingEmail: null, timezone: body.timezone ?? "Asia/Kolkata", locale: "en", language: body.language ?? null, weekStartsOn: WEEK_STARTS_ON, reminderEnabled: true, reminderTime: "20:00" };
    S.users.set(email, u); newSession(res, email, req.headers["user-agent"] ?? null);
    return [201, userDto(u)];
  }
  if (m === "POST" && path === "/api/v1/auth/login") {
    const u = S.users.get((body.email ?? "").trim().toLowerCase());
    if (!u || u.password !== body.password) throw new HttpError(401, "INVALID_CREDENTIALS", "Incorrect email or password");
    if (u.twoStep) {
      const ticket = randomBytes(16).toString("hex");
      S.twoStepTickets ??= new Map();
      S.twoStepTickets.set(ticket, u.email);
      res.setHeader("Set-Cookie", `loop_two_step=${ticket}; Path=/; HttpOnly; SameSite=Lax`);
      return [200, { twoStepRequired: true }];
    }
    newSession(res, u.email, req.headers["user-agent"] ?? null);
    return [200, userDto(u)];
  }
  // Two-step stand-in: the app code is always MOCK_TOTP; backup codes are made at setup.
  if (m === "POST" && path === "/api/v1/auth/two-step") {
    const ticket = /(?:^|;\s*)loop_two_step=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
    const email = ticket && S.twoStepTickets?.get(ticket);
    const u = email && S.users.get(email);
    if (!u || !u.twoStep) throw new HttpError(401, "TWO_STEP_EXPIRED", "That took too long. Sign in again.");
    let usedBackupCode = false;
    if (body.code) {
      if (body.code !== MOCK_TOTP) throw bad("That code didn’t work. 4 tries left.");
    } else {
      const c = String(body.backupCode ?? "").toUpperCase().replace(/[\s-]/g, "");
      const i = u.twoStep.codes.findIndex((x) => x.replace("-", "") === c);
      if (i < 0) throw bad("That backup code didn’t work. 4 tries left.");
      u.twoStep.codes.splice(i, 1);
      usedBackupCode = true;
    }
    S.twoStepTickets.delete(ticket);
    newSession(res, u.email, req.headers["user-agent"] ?? null);
    return [200, { ...userDto(u), usedBackupCode, backupCodesLeft: u.twoStep.codes.length }];
  }
  if (m === "POST" && path === "/api/v1/auth/logout") { S.sessions.delete(cookieOf(req) ?? ""); res.setHeader("Set-Cookie", "loop_session=; Path=/; Max-Age=0"); return [204];
  }
  if (m === "POST" && path === "/api/v1/auth/forgot-password") return [204];
  for (const p of ["reset-password", "verify-email", "confirm-email-change", "unsubscribe-reminders", "unsubscribe-weekly"]) {
    if (m === "POST" && path === `/api/v1/auth/${p}`) {
      if (body.token !== GOOD_TOKEN) throw new HttpError(400, "INVALID_TOKEN", p.startsWith("unsubscribe") ? "This unsubscribe link is invalid." : "This link is invalid or has expired.");
      if (p === "verify-email" && user) user.emailVerified = true;
      if (p === "reset-password" && (body.password ?? "").length < 8) throw bad("Use at least 8 characters");
      return [204];
    }
  }

  // --- me ---
  if (path === "/api/v1/me/pauses") {
    const u = need(); S.pauses ??= [];
    if (m === "GET") return [200, { pauses: S.pauses.filter((p) => p.to >= TODAY).sort((a, b) => a.from.localeCompare(b.from)) }];
    if (m === "POST") {
      const keepGoing = pauseInput(u, body);
      const p = { id: `p${S.nextId++}`, from: body.from, to: body.to, keepGoing };
      S.pauses.push(p);
      return [201, p];
    }
  }
  if ((r = /^\/api\/v1\/me\/pauses\/([^/]+)$/.exec(path)) && m === "PUT") {
    const u = need(), p = (S.pauses ?? []).find((x) => x.id === r[1] && x.to >= TODAY);
    if (!p) throw new HttpError(404, "NOT_FOUND", "Break not found");
    if (body.to < TODAY) throw bad("The last day can’t be in the past. End the break instead.");
    const keepGoing = pauseInput(u, { ...body, keepGoing: body.keepGoing ?? p.keepGoing }, p);
    // which habits pause changes from today: the days so far stay as they were
    const same = keepGoing.length === p.keepGoing.length && keepGoing.every((id) => p.keepGoing.includes(id));
    const split = p.from < TODAY && body.from < TODAY && !same;
    if (split) S.pauses.push({ id: `p${S.nextId++}`, from: body.from, to: addDays(TODAY, -1), keepGoing: p.keepGoing });
    Object.assign(p, { from: split ? TODAY : body.from, to: body.to, keepGoing });
    return [200, p];
  }
  if ((r = /^\/api\/v1\/me\/pauses\/([^/]+)$/.exec(path)) && m === "DELETE") {
    need(); const p = (S.pauses ?? []).find((x) => x.id === r[1]);
    if (!p) throw new HttpError(404, "NOT_FOUND", "Break not found");
    if (p.from >= TODAY) S.pauses = S.pauses.filter((x) => x !== p); else p.to = addDays(TODAY, -1);
    return [204];
  }
  if (path === "/api/v1/me/import/preview" && m === "POST") return [200, importPreview(need(), readImport(body.__raw))];
  if (path === "/api/v1/me/import" && m === "POST") { const u = need(); return [200, runImport(u, readImport(body.__raw), req.headers["x-import-choices"])]; }
  if (path === "/api/v1/me/export" && m === "GET") {
    const u = need();
    const format = url.searchParams.get("format") ?? "json";
    if (format !== "json" && format !== "csv") throw bad("Invalid enum value. Expected 'json' | 'csv'");
    res.setHeader("content-disposition", `attachment; filename="loop-export-${TODAY}.${format === "csv" ? "zip" : "json"}"`);
    if (format === "csv") {
      // not a real ZIP: the app only saves the bytes, so a stand-in body is enough to check what it does with them
      res.setHeader("content-type", "application/zip");
      return [200, Buffer.from("PK mock zip")];
    }
    const habits = u.habits ?? [];
    return [200, {
      format: "loop-export", version: 1, exportedAt: new Date().toISOString(), today: TODAY,
      account: { email: u.email, name: u.name, timezone: u.timezone },
      habits: habits.map((h) => ({ id: h.id, name: h.name, group: h.group, time: h.time, schedule: h.schedule })),
      checkIns: habits.flatMap((h) => [...h.dates].map((date) => ({ habitId: h.id, date }))),
      progress: [], skips: [], notes: [], pauses: S.pauses ?? [],
    }];
  }
  if (path === "/api/v1/me/sessions" || (r = /^\/api\/v1\/me\/sessions\/([^/]+)$/.exec(path))) {
    const u = need(); const mine = cookieOf(req);
    const own = [...S.sessions].filter(([, email]) => email === u.email).map(([token]) => ({ token, ...(S.sessionMeta?.get(token) ?? { id: token.slice(0, 24), userAgent: null, createdAt: new Date().toISOString() }) }));
    if (path === "/api/v1/me/sessions" && m === "GET") return [200, { sessions: own.map(({ token, ...s }) => ({ ...s, lastUsedAt: s.createdAt, current: token === mine })).sort((a, b) => Number(b.current) - Number(a.current)) }];
    if (path === "/api/v1/me/sessions" && m === "DELETE") { const others = own.filter((s) => s.token !== mine); for (const s of others) S.sessions.delete(s.token); return [200, { signedOut: others.length }]; }
    if (r && m === "DELETE") {
      const s = own.find((x) => x.id === r[1]);
      if (!s) throw new HttpError(404, "NOT_FOUND", "Session not found");
      if (s.token === mine) throw new HttpError(400, "CURRENT_SESSION", "Use Log out to sign out of this device");
      S.sessions.delete(s.token); return [204];
    }
  }
  if (path === "/api/v1/me") {
    const u = need();
    if (m === "GET") return [200, userDto(u)];
    if (m === "PATCH") { for (const k of ["name", "timezone", "reminderEnabled", "reminderTime", "locale", "timeFormat", "weekStartsOn", "moodEnabled", "reviewOnToday", "reviewEmail", "language"]) if (k in body) u[k] = body[k]; return [200, userDto(u)]; }
    if (m === "DELETE") { if (body.password !== u.password) throw new HttpError(403, "WRONG_PASSWORD", "Password is incorrect"); S.users.delete(u.email); res.setHeader("Set-Cookie", "loop_session=; Path=/; Max-Age=0"); return [204]; }
  }
  if (path.startsWith("/api/v1/me/two-step")) {
    const u = need();
    const wrongPassword = () => { if (body.password !== u.password) throw new HttpError(403, "WRONG_PASSWORD", "Password is incorrect"); };
    const status = () => ({ enabled: !!u.twoStep, enabledAt: u.twoStep?.since ?? null, backupCodesLeft: u.twoStep?.codes.length ?? 0 });
    if (m === "GET" && path === "/api/v1/me/two-step") return [200, status()];
    if (m === "POST" && path === "/api/v1/me/two-step/setup") {
      wrongPassword();
      u.pendingTwoStep = true;
      return [200, { secret: MOCK_SECRET, otpauthUrl: `otpauth://totp/Loop%3A${encodeURIComponent(u.email)}?secret=${MOCK_SECRET}&issuer=Loop&algorithm=SHA1&digits=6&period=30` }];
    }
    if (m === "POST" && path === "/api/v1/me/two-step/enable") {
      if (!u.pendingTwoStep) throw bad("Start the setup again");
      if (body.code !== MOCK_TOTP) throw bad("That code didn’t work. Check the time on your phone and try the newest code.");
      u.pendingTwoStep = false;
      u.twoStep = { since: new Date().toISOString(), codes: [...MOCK_BACKUP_CODES] };
      return [200, { backupCodes: u.twoStep.codes }];
    }
    if (m === "POST" && path === "/api/v1/me/two-step/disable") { wrongPassword(); u.twoStep = null; return [204]; }
    if (m === "POST" && path === "/api/v1/me/two-step/backup-codes") {
      wrongPassword();
      u.twoStep.codes = MOCK_BACKUP_CODES.map((c) => { const r = c.replace("-", "").split("").reverse().join(""); return `${r.slice(0, 4)}-${r.slice(4)}`; });
      return [200, { backupCodes: u.twoStep.codes }];
    }
  }
  if (m === "POST" && path === "/api/v1/me/password") { const u = need(); if (body.currentPassword !== u.password) throw new HttpError(403, "WRONG_PASSWORD", "Password is incorrect"); u.password = body.newPassword; return [204]; }
  if (m === "POST" && path === "/api/v1/me/email") { const u = need(); if (body.password !== u.password) throw new HttpError(403, "WRONG_PASSWORD", "Password is incorrect"); u.pendingEmail = body.newEmail; return [204]; }
  if (m === "DELETE" && path === "/api/v1/me/email") { need().pendingEmail = null; return [204]; }
  if (m === "POST" && path === "/api/v1/me/resend-verification") { need(); return [204]; }

  // --- habits ---
  if (path === "/api/v1/habits") {
    need();
    if (m === "GET") {
      const date = q.get("date") ?? TODAY;
      if (date > TODAY) throw bad("Can't look at a future day");
      return [200, { today: TODAY, date, habits: user.habits.filter((h) => h.created <= date).sort(byOrder).map((h) => dto(h, date)) }];
    }
    if (m === "POST") {
      if (!(body.name ?? "").trim()) throw bad("Name is required");
      if (body.kind === "break") {
        assertBreakFields(body);
        const h = { id: `h${S.nextId++}`, kind: "break", name: body.name.trim(), group: "Anytime", time: null, schedule: { type: "daily" }, goal: null, icon: body.icon ?? null, color: body.color ?? null, reminders: [], createdOn: TODAY, cleanSince: cleanSinceFrom(body.cleanSince), slips: new Set() };
        syncClean(h);
        user.habits.push(h);
        return [201, dto(h)];
      }
      if (body.cleanSince) throw bad("Only a habit to break has a clean since date");
      if (body.group !== "Anytime" && !body.time) throw bad("Pick a time, or choose Anytime");
      const h = { id: `h${S.nextId++}`, name: body.name.trim(), group: body.group, time: body.group === "Anytime" ? null : body.time, schedule: withStart(body.schedule) ?? { type: "daily" }, goal: goalFrom(body.goal), icon: body.icon ?? null, color: body.color ?? null, reminders: remindersFrom(body.reminders), amounts: new Map(), created: TODAY, dates: new Set() };
      user.habits.push(h);
      return [201, dto(h)];
    }
  }
  if (path === "/api/v1/habits/order" && m === "PUT") {
    need();
    const ids = body.ids ?? [];
    if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) throw bad("Each habit can be listed only once");
    const listed = ids.map((id) => habitById(id));
    const rest = user.habits.filter((h) => !ids.includes(h.id)).sort(byOrder);
    [...listed, ...rest].forEach((h, i) => { h.position = i; });
    return [200, { today: TODAY, date: TODAY, habits: user.habits.filter((h) => h.created <= TODAY).sort(byOrder).map((h) => dto(h)) }];
  }
  if (path === "/api/v1/habits/archived" && m === "GET") {
    need();
    return [200, { habits: (user.archived ?? []).map((h) => ({ id: h.id, name: h.name, group: h.group, time: h.time, schedule: h.schedule, icon: h.icon ?? null, color: h.color ?? null, kind: h.kind ?? "build", archivedAt: h.archivedAt })) }];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/restore$/.exec(path)) && m === "POST") {
    need(); const i = (user.archived ?? []).findIndex((h) => h.id === r[1]);
    if (i < 0) throw new HttpError(404, "NOT_FOUND", "Habit not found");
    const [h] = user.archived.splice(i, 1); delete h.archivedAt;
    user.habits.push(h);
    return [200, dto(h)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)$/.exec(path))) {
    need(); const h = habitById(r[1]);
    if (m === "GET") return [200, dto(h)];
    if (m === "PATCH" && isBreak(h)) {
      assertBreakFields(body);
      for (const k of ["name", "icon", "color"]) if (k in body) h[k] = body[k];
      if (body.cleanSince) { h.cleanSince = cleanSinceFrom(body.cleanSince); syncClean(h); }
      return [200, dto(h)];
    }
    if (m === "PATCH") {
      if (body.cleanSince) throw bad("Only a habit to break has a clean since date");
      if ("group" in body && body.group !== h.group) h.position = null; // to the end of its new group, like the real API
      for (const k of ["name", "group", "time", "schedule", "icon", "color"]) if (k in body) h[k] = k === "schedule" ? withStart(body[k]) : body[k];
      if ("goal" in body) h.goal = goalFrom(body.goal);
      if ("reminders" in body) h.reminders = remindersFrom(body.reminders);
      if (h.group === "Anytime") h.time = null;
      else if (!h.time) throw bad("Pick a time, or choose Anytime");
      return [200, dto(h)];
    }
    if (m === "DELETE") { endSharing(h.id); user.habits = user.habits.filter((x) => x !== h); (user.archived ??= []).unshift(Object.assign(h, { archivedAt: new Date().toISOString() })); return [204]; }
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/history$/.exec(path)) && m === "GET") {
    need(); const h = habitById(r[1]); const year = Number(q.get("year") ?? TODAY.slice(0, 4));
    if (year > Number(TODAY.slice(0, 4))) throw bad("That year hasn't happened yet");
    return [200, history(h, year)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/completions$/.exec(path)) && m === "GET") {
    need(); const h = habitById(r[1]); const month = q.get("month") ?? TODAY.slice(0, 7);
    return [200, { habitId: h.id, month, dates: [...h.dates].filter((d) => d.startsWith(month)).sort(), ...(isBreak(h) ? { slips: [...h.slips].filter((d) => d.startsWith(month)).sort() } : {}), notes: [...(h.notes ?? new Map())].filter(([d]) => d.startsWith(month)).sort(([a], [b]) => a.localeCompare(b)).map(([date, text]) => ({ date, text })), startDate: h.created, today: TODAY }];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/slips\/([^/]+)$/.exec(path)) && (m === "PUT" || m === "DELETE")) {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    if (!isBreak(h)) throw bad("Only a habit to break can have slips");
    if (date > TODAY) throw bad("Can't log a slip on a future day");
    if (date < h.cleanSince) throw bad("That's before this habit's clean since date");
    if (m === "PUT") h.slips.add(date); else h.slips.delete(date);
    syncClean(h);
    return [200, dto(h, date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/completions\/([^/]+)$/.exec(path)) && (m === "PUT" || m === "DELETE")) {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    assertBuild(h);
    if (h.timer?.date === date) h.timer = null;
    if (m === "PUT") {
      if (date > TODAY) throw bad("Can't record a check-in for a future date");
      if (date < h.created) throw bad("This habit didn't exist yet on that day");
      h.dates.add(date); h.skips?.delete(date);
      if (h.goal) (h.amounts ??= new Map()).set(date, Math.max(h.amounts.get(date) ?? 0, h.goal.target));
    } else { h.dates.delete(date); h.amounts?.delete(date); }
    return [200, dto(h, date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/notes\/([^/]+)$/.exec(path)) && (m === "PUT" || m === "DELETE")) {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    const text = m === "PUT" ? String(body.text ?? "").trim() : "";
    if (text.length > 500) throw bad("Keep notes to 500 characters or fewer");
    if (date > TODAY) throw bad("Can't add a note to a future day");
    if (date < h.created) throw bad("This habit didn't exist yet on that day");
    if (text) (h.notes ??= new Map()).set(date, text); else h.notes?.delete(date);
    return [200, dto(h, date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/skips\/([^/]+)$/.exec(path)) && (m === "PUT" || m === "DELETE")) {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    assertBuild(h);
    if (m === "PUT" && h.timer?.date === date) h.timer = null;
    if (m === "PUT") { if (date < h.created) throw bad("This habit didn't exist yet on that day"); (h.skips ??= new Set()).add(date); h.dates.delete(date); h.amounts?.delete(date); }
    else h.skips?.delete(date);
    return [200, dto(h, date > TODAY ? TODAY : date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/timer\/([^/]+)$/.exec(path)) && m === "PUT") {
    const u = need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    if (!h.goal?.timed) throw bad("This habit has no timer");
    if (date !== TODAY && h.timer?.date !== date) throw bad("A timer can only be started today");
    if (body.running) for (const o of u.habits) if (o !== h && o.timer?.since != null) { settleTimer(o); Object.assign(o.timer, { seconds: timerSeconds(o.timer), since: null }); }
    h.timer = { date, seconds: Math.min(body.seconds, body.target), since: body.running ? nowMs() - (body.agoMs ?? 0) : null, target: body.target };
    return [200, dto(h, date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/progress\/([^/]+)$/.exec(path)) && m === "PUT") {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    assertBuild(h);
    if (!h.goal) throw bad("This habit has no count goal");
    if (date > TODAY) throw bad("Can't record a check-in for a future date");
    const amount = body.amount;
    if (h.timer?.date === date) h.timer = null;
    if (!Number.isInteger(amount) || amount < 0 || amount > 10000) throw bad("Invalid amount");
    (h.amounts ??= new Map()).set(date, amount);
    if (amount >= h.goal.target) h.dates.add(date); else h.dates.delete(date);
    return [200, dto(h, date)];
  }

  // --- water ---
  if (path === "/__test/water-seed") { const u = S.users.get("demo@loop.local"); seedWater(u); return [200, { ok: true }]; }
  if (path === "/api/v1/water" && m === "GET") return [200, waterOverview(need())];
  if (path === "/api/v1/water/settings" && m === "PUT") {
    const u = need();
    if (body.birthYear != null && body.birthYear > YEAR) throw bad("Birth year can’t be in the future.");
    u.water ??= { settings: { ...WATER_DEFAULTS }, entries: [], days: new Map() };
    for (const k of Object.keys(WATER_DEFAULTS)) if (k in body) u.water.settings[k] = body[k];
    if ("weight" in body) u.water.settings.weightKg = body.weight === null ? null : Math.round((body.weightUnit === "lb" ? body.weight * 0.45359237 : body.weight) * 10) / 10;
    return [200, waterOverview(u)];
  }
  if (path === "/api/v1/water/stats" && m === "GET") { const u = need(); if (!u.water) throw new HttpError(409, "WATER_NOT_SET_UP", "Set up water tracking first."); return [200, waterStatsFor(u, Number(q.get("range") ?? 30))]; }
  if ((r = /^\/api\/v1\/water\/days\/([^/]+)$/.exec(path))) {
    const u = need(); if (!u.water) throw new HttpError(409, "WATER_NOT_SET_UP", "Set up water tracking first.");
    if (r[1] > TODAY) throw new HttpError(400, "FUTURE_DATE", "You can’t log water for a day that hasn’t happened yet.");
    if (m === "PATCH") { const d = u.water.days.get(r[1]) ?? {}; Object.assign(d, body); u.water.days.set(r[1], d); }
    return [200, waterDay(u, r[1])];
  }
  if (path === "/api/v1/water/entries" && m === "POST") {
    const u = need(); if (!u.water) throw new HttpError(409, "WATER_NOT_SET_UP", "Set up water tracking first.");
    const date = body.date ?? TODAY;
    if (date > TODAY) throw new HttpError(400, "FUTURE_DATE", "You can’t log water for a day that hasn’t happened yet.");
    const ml = Math.round(body.unit === "l" ? body.amount * 1000 : body.amount);
    if (!(ml >= 10 && ml <= 5000)) throw bad("Log between 10 ml and 5 L at a time.");
    const total = u.water.entries.filter((e) => e.date === date).reduce((a, e) => a + e.amountMl, 0);
    if (total + ml > 10000) throw new HttpError(400, "TOO_MUCH", "That would be more than 10 L in a day. Check the amount.");
    u.water.entries.push({ id: `w${S.nextId++}`, date, amountMl: ml, loggedAt: new Date().toISOString() });
    return [201, waterDay(u, date)];
  }
  if ((r = /^\/api\/v1\/water\/entries\/([^/]+)$/.exec(path)) && m === "DELETE") {
    const u = need(); const e = u.water?.entries.find((x) => x.id === r[1]);
    if (!e) throw new HttpError(404, "NOT_FOUND", "Entry not found");
    u.water.entries = u.water.entries.filter((x) => x !== e);
    return [200, waterDay(u, e.date)];
  }

  // --- money ---
  if (path === "/__test/money-seed") { seedMoney(S.users.get("demo@loop.local")); return [200, { ok: true }]; }
  if (path === "/__test/goals-seed") { seedGoals(S.users.get("demo@loop.local")); return [200, { ok: true }]; }
  if (path.startsWith("/api/v1/money") || path === "/api/v1/analytics/money") { const out = moneyRoute(m, path, q, body, need()); if (out) return out; }

  // --- sleep ---
  if (path === "/__test/review-seed") { seedReview(S.users.get("demo@loop.local"), body); return [200, { ok: true }]; }
  if (path.startsWith("/api/v1/review")) { const out = reviewRoute(m, path, q, body, need()); if (out) return out; }
  if (path === "/__test/tasks-seed") { seedTasks(S.users.get("demo@loop.local")); return [200, { ok: true }]; }
  if (path.startsWith("/api/v1/tasks")) { const out = await taskRoute(m, path, q, body, need()); if (out) return out; }
  if (path === "/__test/break-seed") { const u = S.users.get("demo@loop.local"); seedBreak(u); return [200, { ok: true }]; }
  // body.unverified: the demo account hasn't confirmed its email. body.noName: it has no name yet.
  if (path === "/__test/shared-seed") { const u = S.users.get("demo@loop.local"); seedShared(u, body); if (body.unverified) u.emailVerified = false; if (body.noName) u.name = null; return [200, { ok: true }]; }
  if (path.startsWith("/api/v1/shared") || path.startsWith("/api/v1/share-invites")) { const out = sharedRoute(m, path, q, body, need); if (out) return out; }
  if (path === "/__test/advance") { skewMs += Number(body.seconds) * 1000; return [200, { ok: true }]; }
  if (path === "/__test/timed-seed") {
    // Read (20 min) and Practise guitar (30 min, 12 done), beside the usual habits
    const u = S.users.get("demo@loop.local"), read = u.habits.find((h) => h.id === "h5");
    Object.assign(read, { name: "Read", goal: { target: 20, unit: "minutes", timed: true }, icon: "book-open", color: "amber" });
    read.dates.delete(TODAY);
    const dates = new Set(); for (let i = 1; i <= 12; i++) dates.add(addDays(TODAY, -i));
    u.habits.push({ id: `h${S.nextId++}`, name: "Practise guitar", group: "Evening", time: "18:00", schedule: { type: "daily" }, goal: { target: 30, unit: "minutes", timed: true }, icon: "music", color: "pink", reminders: [], amounts: new Map([[TODAY, 12]]), created: addDays(TODAY, -60), dates });
    return [200, { ok: true }];
  }
  if (path === "/__test/habits-seed") { const u = S.users.get("demo@loop.local"); seedHabits(u); return [200, { ok: true }]; }
  if (path === "/__test/sleep-seed") { const u = S.users.get("demo@loop.local"); seedSleep(u); return [200, { ok: true }]; }
  if (path === "/__test/period-seed") { seedPeriod(S.users.get("demo@loop.local"), body); return [200, { ok: true }]; }
  if ((r = /^\/api\/v1\/period(\/\w+)?$/.exec(path))) return [200, periodRoute(need(), r[1] ?? "", m, body)];
  if (path === "/__test/mood-seed") { seedMood(S.users.get("demo@loop.local"), body); return [200, { ok: true }]; }
  if (path === "/api/v1/mood" && m === "GET") return [200, moodDay(need(), q.get("date") ?? TODAY)];
  if (path === "/api/v1/mood/entries" && m === "POST") {
    const u = need(), date = body.date ?? TODAY; checkMood({ level: null, ...body }, date);
    if (moodsOf(u).filter((e) => e.date === date).length >= MOOD_MAX) throw new HttpError(400, "TOO_MANY_MOODS", "5 moods are already logged on this day. Change one instead.");
    const now = istMinute(new Date().toISOString());
    u.moods.push({ id: `md${S.nextId++}`, date, level: body.level, tags: body.tags ?? [], note: body.note || null, time: date === TODAY ? `${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}` : null });
    return [201, moodDay(u, date)];
  }
  if ((r = /^\/api\/v1\/mood\/entries\/([^/]+)$/.exec(path))) {
    const u = need(); const e = moodsOf(u).find((x) => x.id === r[1]);
    if (!e) throw new HttpError(404, "NOT_FOUND", "Mood not found");
    if (m === "PATCH") { checkMood(body, e.date); for (const k of ["level", "tags", "note"]) if (k in body) e[k] = body[k]; return [200, moodDay(u, e.date)]; }
    if (m === "DELETE") { u.moods = u.moods.filter((x) => x !== e); return [200, moodDay(u, e.date)]; }
  }
  if (path === "/api/v1/mood/stats" && m === "GET") {
    const u = need(), range = Number(q.get("range") ?? 30);
    if (range > 90 && !proOf(u)) throw new HttpError(402, "PRO_REQUIRED", "A year of moods needs Loop Plus.");
    return [200, moodStatsFor(u, range)];
  }
  if (path === "/api/v1/sleep" && m === "GET") return [200, sleepDay(need(), q.get("date") ?? TODAY)];
  if (path === "/api/v1/sleep/entries" && m === "POST") { const u = need(); return [201, sleepDay(u, saveSleep(u, null, body))]; }
  if ((r = /^\/api\/v1\/sleep\/entries\/([^/]+)$/.exec(path))) {
    const u = need(); const e = sleepOf(u).entries.find((x) => x.id === r[1]);
    if (!e) throw new HttpError(404, "NOT_FOUND", "Sleep not found");
    if (m === "PATCH") return [200, sleepDay(u, saveSleep(u, e, body))];
    if (m === "DELETE") { sleepOf(u).entries = sleepOf(u).entries.filter((x) => x !== e); return [200, sleepDay(u, e.date)]; }
  }
  if (path === "/api/v1/sleep/goal" && m === "PUT") { const u = need(); sleepOf(u).goal = body.goalMinutes; return [200, sleepGoal(u)]; }
  if (path === "/__test/billing") { const u = S.users.get("demo@loop.local"); Object.assign(billingOf(u), body); return [200, { ok: true }]; }
  if (path.startsWith("/api/v1/billing")) { const out = billingRoute(m, path, body, need()); if (out) return out; }
  if (path === "/api/v1/sleep/stats" && m === "GET" && Number(q.get("range")) > 90 && !proOf(need())) throw new HttpError(402, "PRO_REQUIRED", "A year of sleep needs Loop Plus.");
  if (path === "/api/v1/sleep/stats" && m === "GET") return [200, sleepStatsFor(need(), Number(q.get("range") ?? 30))];

  // --- analytics ---
  if (path === "/api/v1/analytics/week") {
    need(); const start = startOfWeek(q.get("date") ?? TODAY);
    return [200, { days: Array.from({ length: 7 }, (_, i) => { const d = addDays(start, i); const st = dayStats(user, d); return { date: Number(d.slice(8)), isoDate: d, label: LABELS[weekday(d)], percent: d > TODAY ? null : st.percent, total: d > TODAY ? 0 : st.total, isToday: d === TODAY }; }) }];
  }
  if (path === "/api/v1/analytics/overview") {
    need(); const start = startOfWeek(TODAY);
    const thisWeek = [], lastWeek = [];
    for (let d = start; d <= TODAY; d = addDays(d, 1)) { thisWeek.push(dayStats(user, d)); lastWeek.push(dayStats(user, addDays(d, -7))); }
    const rate = avg(thisWeek), prev = avg(lastWeek);
    const best = user.habits.map((h) => ({ h, s: streak(h.schedule, h.dates, TODAY, skipsOf(h)) })).sort((a, b) => b.s - a.s)[0];
    return [200, { completionRate: rate, lastWeekRate: prev, delta: rate !== null && prev !== null ? rate - prev : null, checkIns: thisWeek.reduce((s, d) => s + d.done, 0), perfectDays: thisWeek.filter((d) => d.total > 0 && d.percent === 100).length, bestStreak: best ? { habitId: best.h.id, name: best.h.name, streak: best.s, unit: best.h.schedule.type === "weekly" ? "week" : "day" } : null }];
  }
  if (path === "/api/v1/analytics/habits") {
    need(); const r = Number(q.get("range") ?? 30);
    if (![7, 30, 90, 365].includes(r)) throw bad("Use 7, 30, 90 or 365");
    if (r > 90 && !proOf(user)) throw new HttpError(402, "PRO_REQUIRED", "A year of habit analytics needs Loop Plus.");
    return [200, habitStatsFor(user, r)];
  }
  if (path === "/api/v1/analytics/heatmap") {
    need(); const n = Number(q.get("days") ?? 84);
    return [200, { days: Array.from({ length: n }, (_, i) => { const d = addDays(TODAY, i - n + 1); const p = dayStats(user, d).percent; return { date: d, level: !p ? 0 : Math.min(4, Math.ceil(p / 25)) }; }) }];
  }
  throw new HttpError(404, "NOT_FOUND", `No route for ${m} ${path}`);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  try {
    const fi = S.failNext.findIndex((f) => f.method === req.method && url.pathname.includes(f.match));
    if (fi >= 0 && !url.pathname.startsWith("/__test")) { S.failNext.splice(fi, 1); throw new HttpError(500, "INTERNAL", "Injected failure"); }
    const [status, payload] = await route(req, res, url, sessionUser(req));
    res.statusCode = status; res.end(payload === undefined ? "" : Buffer.isBuffer(payload) ? payload : JSON.stringify(payload));
  } catch (e) {
    res.statusCode = e.status ?? 500;
    res.end(JSON.stringify({ error: { code: e.code ?? "INTERNAL", message: e.message } }));
  }
}).listen(PORT, () => console.log(`mock API on ${PORT}, today = ${TODAY}`));
