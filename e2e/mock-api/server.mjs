// A stand-in for the Loop API, used by the browser tests (npm run test:e2e).
// It is stateful (sign-in sessions, habits, check-ins, schedules, past days) and mirrors the real server's rules
// (loop-server/src/lib/schedule.ts) closely enough to exercise the whole UI without a database.
// Test controls live under /__test/*.
import http from "node:http";
import { randomBytes } from "node:crypto";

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

// skipped days (sk): not expected, never a miss, never break a streak; each one lowers an "N a week" target by one
const NONE = new Set();
const weekTarget = (s, sk, ws) => Math.max(0, s.times - countIn(sk, ws, addDays(ws, 6)));
function dueOn(s, d, set, sk = NONE) {
  if (sk.has(d)) return false;
  if (s.type === "daily") return true;
  if (s.type === "days") return s.days.includes(weekday(d));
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
      if (h.dates.has(d)) extend(d, d); else if (!sk.has(d) && d !== TODAY) run = 0;
    }
  }
  return { best, current: run };
}
function history(h, year) {
  const sk = skipsOf(h), goal = h.goal;
  const amountOn = (d, st) => Math.max(h.amounts?.get(d) ?? 0, st === "done" ? goal.target : 0);
  const days = [];
  for (let d = `${year}-01-01`; d <= `${year}-12-31`; d = addDays(d, 1)) { const status = dayStatus(h, d, sk); days.push(goal ? { date: d, status, amount: amountOn(d, status) } : { date: d, status }); }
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
/** A habit's skipped days: its own, plus every day of a break. */
function skipsOf(h) {
  const out = new Set(h.skips ?? []);
  for (const p of S.pauses ?? []) for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.add(d);
  return out;
}
const dto = (h, asOf = TODAY, sk = skipsOf(h)) => ({
  id: h.id, name: h.name, group: h.group, time: h.time ?? null, done: h.dates.has(asOf),
  streak: streak(h.schedule, h.dates, asOf, sk), streakUnit: h.schedule.type === "weekly" ? "week" : "day",
  schedule: h.schedule, due: dueOn(h.schedule, asOf, h.dates, sk),
  ...(h.schedule.type === "weekly" ? { weekDone: countIn(h.dates, startOfWeek(asOf), asOf), weekTarget: weekTarget(h.schedule, sk, startOfWeek(asOf)) } : {}),
  rate7: rate7(h.schedule, h.dates, asOf, sk),
  skipped: !h.dates.has(asOf) && sk.has(asOf),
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
const goalFrom = (g) => (g ? { target: g.target, unit: g.unit || null } : null);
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
const userDto = (u) => ({ id: u.id, email: u.email, emailVerified: u.emailVerified, pendingEmail: u.pendingEmail, name: u.name, timezone: u.timezone, locale: u.locale, weekStartsOn: u.weekStartsOn, reminderEnabled: u.reminderEnabled, reminderTime: u.reminderTime });

function readBody(req) { return new Promise((resolve) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { resolve(b ? JSON.parse(b) : {}); } catch { resolve({}); } }); }); }
const cookieOf = (req) => /(?:^|;\s*)loop_session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
const sessionUser = (req) => { const email = S.sessions.get(cookieOf(req) ?? ""); return email ? S.users.get(email) : undefined; };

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

// ---------- routes ----------
async function route(req, res, url, user) {
  const { pathname: path, searchParams: q } = url;
  const m = req.method;
  const body = ["POST", "PATCH", "PUT", "DELETE"].includes(m) ? await readBody(req) : {};
  const habitById = (id) => { const h = (user?.habits ?? []).find((x) => x.id === id); if (!h) throw new HttpError(404, "NOT_FOUND", "Habit not found"); return h; };
  const need = () => { if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Please sign in"); return user; };
  let r;

  // --- test controls ---
  if (path === "/__test/reset") { S = fresh(); return [200, { ok: true }]; }
  if (path === "/__test/config") { if ("blockCookie" in body) S.blockCookie = !!body.blockCookie; if (body.failNext) S.failNext = body.failNext; return [200, { ok: true }]; }
  // body.userAgent: what that "device" reported, for the signed-in devices list
  if (path === "/__test/session") { const token = randomBytes(16).toString("hex"); S.sessions.set(token, "demo@loop.local"); meta(token, body.userAgent ?? null); return [200, { token }]; }

  // --- auth ---
  if (m === "POST" && path === "/api/v1/auth/register") {
    if (!EMAIL_RE.test(body.email ?? "")) throw bad("Enter a valid email");
    if ((body.password ?? "").length < 8) throw bad("Use at least 8 characters");
    const email = body.email.trim().toLowerCase();
    if (S.users.has(email)) throw new HttpError(409, "EMAIL_TAKEN", "An account with that email already exists");
    const u = { habits: [], id: `u${S.users.size + 1}`, email, password: body.password, name: body.name || null, emailVerified: false, pendingEmail: null, timezone: body.timezone ?? "Asia/Kolkata", locale: "en", weekStartsOn: WEEK_STARTS_ON, reminderEnabled: true, reminderTime: "20:00" };
    S.users.set(email, u); newSession(res, email, req.headers["user-agent"] ?? null);
    return [201, userDto(u)];
  }
  if (m === "POST" && path === "/api/v1/auth/login") {
    const u = S.users.get((body.email ?? "").trim().toLowerCase());
    if (!u || u.password !== body.password) throw new HttpError(401, "INVALID_CREDENTIALS", "Incorrect email or password");
    newSession(res, u.email, req.headers["user-agent"] ?? null);
    return [200, userDto(u)];
  }
  if (m === "POST" && path === "/api/v1/auth/logout") { S.sessions.delete(cookieOf(req) ?? ""); res.setHeader("Set-Cookie", "loop_session=; Path=/; Max-Age=0"); return [204];
  }
  if (m === "POST" && path === "/api/v1/auth/forgot-password") return [204];
  for (const p of ["reset-password", "verify-email", "confirm-email-change", "unsubscribe-reminders"]) {
    if (m === "POST" && path === `/api/v1/auth/${p}`) {
      if (body.token !== GOOD_TOKEN) throw new HttpError(400, "INVALID_TOKEN", p === "unsubscribe-reminders" ? "This unsubscribe link is invalid." : "This link is invalid or has expired.");
      if (p === "reset-password" && (body.password ?? "").length < 8) throw bad("Use at least 8 characters");
      return [204];
    }
  }

  // --- me ---
  if (path === "/api/v1/me/pauses") {
    need();
    if (m === "GET") return [200, { pauses: (S.pauses ?? []).filter((p) => p.to >= TODAY) }];
    if (m === "POST") {
      if (!body.from || !body.to) throw bad("Use YYYY-MM-DD");
      if (body.to < body.from) throw bad("The last day must be on or after the first day");
      if (addDays(body.from, 89) < body.to) throw bad("A break can last at most 90 days");
      const p = { id: `p${S.nextId++}`, from: body.from, to: body.to };
      (S.pauses ??= []).push(p);
      return [201, p];
    }
  }
  if ((r = /^\/api\/v1\/me\/pauses\/([^/]+)$/.exec(path)) && m === "DELETE") {
    need(); const p = (S.pauses ?? []).find((x) => x.id === r[1]);
    if (!p) throw new HttpError(404, "NOT_FOUND", "Break not found");
    if (p.from >= TODAY) S.pauses = S.pauses.filter((x) => x !== p); else p.to = addDays(TODAY, -1);
    return [204];
  }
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
    if (m === "PATCH") { for (const k of ["name", "timezone", "reminderEnabled", "reminderTime", "locale", "weekStartsOn"]) if (k in body) u[k] = body[k]; return [200, userDto(u)]; }
    if (m === "DELETE") { if (body.password !== u.password) throw new HttpError(403, "WRONG_PASSWORD", "Password is incorrect"); S.users.delete(u.email); res.setHeader("Set-Cookie", "loop_session=; Path=/; Max-Age=0"); return [204]; }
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
      if (body.group !== "Anytime" && !body.time) throw bad("Pick a time, or choose Anytime");
      const h = { id: `h${S.nextId++}`, name: body.name.trim(), group: body.group, time: body.group === "Anytime" ? null : body.time, schedule: body.schedule ?? { type: "daily" }, goal: goalFrom(body.goal), icon: body.icon ?? null, color: body.color ?? null, reminders: remindersFrom(body.reminders), amounts: new Map(), created: TODAY, dates: new Set() };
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
    return [200, { habits: (user.archived ?? []).map((h) => ({ id: h.id, name: h.name, group: h.group, time: h.time, schedule: h.schedule, icon: h.icon ?? null, color: h.color ?? null, archivedAt: h.archivedAt })) }];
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
    if (m === "PATCH") {
      if ("group" in body && body.group !== h.group) h.position = null; // to the end of its new group, like the real API
      for (const k of ["name", "group", "time", "schedule", "icon", "color"]) if (k in body) h[k] = body[k];
      if ("goal" in body) h.goal = goalFrom(body.goal);
      if ("reminders" in body) h.reminders = remindersFrom(body.reminders);
      if (h.group === "Anytime") h.time = null;
      else if (!h.time) throw bad("Pick a time, or choose Anytime");
      return [200, dto(h)];
    }
    if (m === "DELETE") { user.habits = user.habits.filter((x) => x !== h); (user.archived ??= []).unshift(Object.assign(h, { archivedAt: new Date().toISOString() })); return [204]; }
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/history$/.exec(path)) && m === "GET") {
    need(); const h = habitById(r[1]); const year = Number(q.get("year") ?? TODAY.slice(0, 4));
    if (year > Number(TODAY.slice(0, 4))) throw bad("That year hasn't happened yet");
    return [200, history(h, year)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/completions$/.exec(path)) && m === "GET") {
    need(); const h = habitById(r[1]); const month = q.get("month") ?? TODAY.slice(0, 7);
    return [200, { habitId: h.id, month, dates: [...h.dates].filter((d) => d.startsWith(month)).sort(), notes: [...(h.notes ?? new Map())].filter(([d]) => d.startsWith(month)).sort(([a], [b]) => a.localeCompare(b)).map(([date, text]) => ({ date, text })), startDate: h.created, today: TODAY }];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/completions\/([^/]+)$/.exec(path)) && (m === "PUT" || m === "DELETE")) {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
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
    if (m === "PUT") { if (date < h.created) throw bad("This habit didn't exist yet on that day"); (h.skips ??= new Set()).add(date); h.dates.delete(date); h.amounts?.delete(date); }
    else h.skips?.delete(date);
    return [200, dto(h, date > TODAY ? TODAY : date)];
  }
  if ((r = /^\/api\/v1\/habits\/([^/]+)\/progress\/([^/]+)$/.exec(path)) && m === "PUT") {
    need(); const h = habitById(r[1]); const date = r[2] === "today" ? TODAY : r[2];
    if (!h.goal) throw bad("This habit has no count goal");
    if (date > TODAY) throw bad("Can't record a check-in for a future date");
    const amount = body.amount;
    if (!Number.isInteger(amount) || amount < 0 || amount > 10000) throw bad("Invalid amount");
    (h.amounts ??= new Map()).set(date, amount);
    if (amount >= h.goal.target) h.dates.add(date); else h.dates.delete(date);
    return [200, dto(h, date)];
  }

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
