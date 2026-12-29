// The period rules, copied from loop-server src/lib/period.ts with the types taken out. Change that file first, then this one.
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const badRequest = (message) => Object.assign(new Error(message), { status: 400, code: "VALIDATION_ERROR" });
// Period tracking rules, as pure functions (tests/period.test.ts).
//
// A period runs from its first day to its last (local days). A cycle runs from the first day of one period to the day before the
// next. The next period is the usual cycle added to the last first day, always with a range beside it. There are no fertile days
// or ovulation here on purpose: dates alone can't place them well enough to rely on.
export const FLOWS = ["spots", "light", "medium", "heavy"];
/** By the key that is stored. Keep in step with SYMPTOMS in the web app and the mobile app (lib/period.ts). */
export const SYMPTOMS = ["cramps", "headache", "tired", "bloated", "breasts", "back", "acne", "mood", "cravings", "sleep"];
export const MAX_PERIOD_NOTE = 200;
/** How far back a day can be added or fixed. */
export const PERIOD_PAST_DAYS = 365;
/** Usual lengths a person can give, in days. */
export const CYCLE_LENGTHS = [15, 60];
export const PERIOD_LENGTHS = [1, 14];
export const DEFAULT_CYCLE = 28;
export const DEFAULT_PERIOD = 5;
/** A period with no last day is counted this long, then Loop asks when it ended. */
export const OPEN_DAYS = 10;
/** Bleeding that starts again after at most this many days off is the same period. */
export const JOIN_GAP = 2;
/** Longer cycles are left out of the figures: a period was probably not logged. */
export const MAX_CYCLE = 60;
/** The usual cycle and period come from this many of the latest ones. */
export const RECENT = 6;
/** Full cycles needed before Loop uses them instead of the length the person gave. */
export const MIN_CYCLES = 2;
/** Days either side of the date until then. */
export const FIRST_GUESS_SPREAD = 4;
/**
 * After that: this many standard deviations, within the limits. In a simulation (cycle lengths and spread as in Bull and others,
 * 2019) the next period started inside it 79% of the time after 2 cycles and 87% after 6.
 */
export const SPREAD_DEVIATIONS = 1.5;
export const SPREAD_LIMITS = [2, 7];
/** Analytics looks at this many full cycles. */
export const NOTED_CYCLES = 5;
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const oldestFirst = (ps) => [...ps].sort((a, b) => (a.start < b.start ? -1 : 1));
const min = (a, b) => (a < b ? a : b);
/** The last day that counts so far: an open period runs to today, but no longer than OPEN_DAYS. */
export const lastDayOf = (p, today) => p.end ?? min(today, addDays(p.start, OPEN_DAYS - 1));
export const periodOn = (ps, date, today) => ps.find((p) => p.start <= date && date <= lastDayOf(p, today)) ?? null;
/** An open period past OPEN_DAYS: the app asks when it ended. */
export const needsEnd = (ps, today) => ps.find((p) => p.end === null && today > addDays(p.start, OPEN_DAYS - 1)) ?? null;
// ---------------------------------------------------------------- changes
/** Periods that touch, or are at most JOIN_GAP days apart, become one. */
function join(ps, today) {
    const out = [];
    for (const p of oldestFirst(ps)) {
        const before = out.at(-1);
        if (before && daysBetween(lastDayOf(before, today), p.start) <= JOIN_GAP + 1) {
            const longer = p.end !== null && before.end !== null ? (p.end > before.end ? p.end : before.end) : null;
            out[out.length - 1] = { start: before.start, end: longer };
        }
        else
            out.push({ ...p });
    }
    return out;
}
/** An open period that is over because another one starts later gets its likely last day. */
const closeOpen = (ps, usual, today) => ps.map((p) => (p.end === null ? { ...p, end: min(addDays(p.start, Math.min(usual, OPEN_DAYS) - 1), today) } : p));
/** "My period started" on `date`. Inside a period nothing changes, except that one that ended goes on again when `date` is today. */
export function startPeriod(ps, date, today, usual) {
    const running = periodOn(ps, date, today);
    if (running)
        return date === today && running.end !== null ? ps.map((p) => (p === running ? { ...p, end: null } : p)) : [...ps];
    const later = oldestFirst(ps).find((p) => p.start > date);
    if (later) {
        // filling in the past: as long as usual, but never into the next period
        const end = min(addDays(date, usual - 1), addDays(later.start, -1));
        const joins = daysBetween(date, later.start) <= JOIN_GAP + 1;
        return join([...ps, { start: date, end: joins ? date : min(end, addDays(later.start, -(JOIN_GAP + 2))) }], today);
    }
    // the newest: it is still going on unless it would be over by now
    const over = addDays(date, usual - 1) < today;
    const last = oldestFirst(ps).at(-1);
    const goesOn = last && daysBetween(lastDayOf(last, today), date) <= JOIN_GAP + 1;
    const rest = goesOn ? ps.map((p) => (p.end === null ? { ...p, end: lastDayOf(p, today) } : p)) : closeOpen(ps, usual, today);
    return join([...rest, { start: date, end: over ? addDays(date, usual - 1) : null }], today);
}
/** `date` was the last day of the period it belongs to (or of the open one). */
export function endPeriod(ps, date, today) {
    const p = oldestFirst(ps).find((x) => x.end === null && x.start <= date) ?? periodOn(ps, date, today);
    if (!p)
        throw badRequest("No period was going on that day.");
    return ps.map((x) => (x === p ? { ...x, end: date } : x));
}
/** Marks one day as a period day, or not. */
export function setPeriodDay(ps, date, on, today) {
    const p = periodOn(ps, date, today);
    if (on === !!p)
        return [...ps];
    if (on) {
        // a day long after an open period belongs to a new one, so that one ends where it was counted to
        const rest = ps.map((x) => (x.end === null && x.start < date ? { ...x, end: lastDayOf(x, today) } : x));
        return join([...rest, { start: date, end: date }], today);
    }
    const last = lastDayOf(p, today);
    if (p.start === last)
        return ps.filter((x) => x !== p);
    if (date === p.start)
        return ps.map((x) => (x === p ? { ...x, start: addDays(date, 1) } : x));
    if (date === last)
        return ps.map((x) => (x === p ? { ...x, end: addDays(date, -1) } : x));
    throw badRequest("To make a period shorter, take off its first or last day.");
}
/** The first day of the period to remove. Unknown: nothing changes, so asking twice is fine. */
export const removePeriod = (ps, start) => ps.filter((p) => p.start !== start);
/** Adds periods from a backup, leaving out any within JOIN_GAP days of one already there. Only the newest may still be going on. */
export function addPeriods(ps, more, today) {
    const out = [...ps];
    for (const m of oldestFirst(more)) {
        const newest = [...out, ...more].every((p) => p.start <= m.start);
        const end = m.end ?? (newest && !needsEnd([m], today) ? null : lastDayOf(m, today));
        const last = end ?? today;
        if (out.every((p) => addDays(lastDayOf(p, today), JOIN_GAP + 1) < m.start || addDays(last, JOIN_GAP + 1) < p.start))
            out.push({ start: m.start, end });
    }
    return oldestFirst(out);
}
// ---------------------------------------------------------------- figures
function median(xs) {
    const s = [...xs].sort((a, b) => a - b);
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}
const deviation = (xs) => {
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};
/** Every cycle, newest first. The one going on now comes first. */
export function cyclesOf(ps, today) {
    const list = oldestFirst(ps);
    return list
        .map((p, i) => {
        const next = list[i + 1];
        const days = next ? daysBetween(p.start, next.start) : daysBetween(p.start, today) + 1;
        return { start: p.start, days, periodDays: daysBetween(p.start, lastDayOf(p, today)) + 1, current: !next, counted: !!next && days <= MAX_CYCLE };
    })
        .reverse();
}
const usualFrom = (logged, need, given, fallback) => logged.length >= need
    ? { days: median(logged), from: "logged", shortest: Math.min(...logged), longest: Math.max(...logged), count: logged.length }
    : { days: given ?? fallback, from: given ? "given" : "default", shortest: null, longest: null, count: logged.length };
export function usualCycle(ps, today, given) {
    const lengths = cyclesOf(ps, today).filter((c) => c.counted).slice(0, RECENT).map((c) => c.days);
    return usualFrom(lengths, MIN_CYCLES, given.cycleLength, DEFAULT_CYCLE);
}
export function usualPeriod(ps, given) {
    const lengths = oldestFirst(ps).filter((p) => p.end !== null).reverse().slice(0, RECENT).map((p) => daysBetween(p.start, p.end) + 1);
    return usualFrom(lengths, MIN_CYCLES, given.periodLength, DEFAULT_PERIOD);
}
export function nextPeriod(ps, today, given) {
    const last = oldestFirst(ps).at(-1);
    if (!last)
        return null;
    const lengths = cyclesOf(ps, today).filter((c) => c.counted).slice(0, RECENT).map((c) => c.days);
    const usual = usualCycle(ps, today, given);
    const spread = lengths.length >= MIN_CYCLES ? Math.min(SPREAD_LIMITS[1], Math.max(SPREAD_LIMITS[0], Math.round(SPREAD_DEVIATIONS * deviation(lengths)))) : FIRST_GUESS_SPREAD;
    const date = addDays(last.start, usual.days);
    return { date, from: addDays(date, -spread), to: addDays(date, spread) };
}
export function doctorReason(ps, today, predict) {
    const cycles = cyclesOf(ps, today);
    const latest = cycles[0];
    if (!latest)
        return null;
    if (latest.periodDays > 7)
        return "long";
    // without dates (pregnancy, birth control, menopause) gaps and uneven cycles are expected
    if (!predict)
        return null;
    if (latest.days > 90)
        return "none";
    const recent = cycles.filter((c) => c.counted).slice(0, 3);
    return recent.filter((c) => c.days < 21 || c.days > 35).length >= 2 ? "cycles" : null;
}
/** Which symptoms came up in the last full cycles, most often first. */
export function symptomsNoted(ps, notes, today) {
    const full = cyclesOf(ps, today).filter((c) => c.counted).slice(0, NOTED_CYCLES);
    const found = new Map();
    for (const n of notes) {
        const c = full.find((x) => x.start <= n.date && n.date < addDays(x.start, x.days));
        if (!c)
            continue;
        for (const s of n.symptoms) {
            const f = found.get(s) ?? { cycles: new Set(), days: [] };
            f.cycles.add(c.start);
            f.days.push(daysBetween(c.start, n.date) + 1);
            found.set(s, f);
        }
    }
    return {
        cycles: full.length,
        symptoms: [...found]
            .map(([symptom, f]) => {
            const days = f.days.sort((a, b) => a - b);
            const from = days[Math.floor((days.length - 1) / 4)], to = days[Math.ceil(((days.length - 1) * 3) / 4)];
            // spread over more than a week, or seen in one cycle only, says nothing about when
            const clear = f.cycles.size >= 2 && to - from <= 6;
            return { symptom, cycles: f.cycles.size, fromDay: clear ? from : null, toDay: clear ? to : null };
        })
            .sort((a, b) => b.cycles - a.cycles || SYMPTOMS.indexOf(a.symptom) - SYMPTOMS.indexOf(b.symptom)),
    };
}
/** The flow logged most often on each day of a period (a tie goes to the heavier), from the last RECENT periods. */
export function flowByDay(ps, notes, today) {
    const counts = new Map();
    for (const p of oldestFirst(ps).slice(-RECENT)) {
        const last = lastDayOf(p, today);
        for (const n of notes) {
            if (!n.flow || n.date < p.start || n.date > last)
                continue;
            const day = daysBetween(p.start, n.date) + 1;
            const c = counts.get(day) ?? new Map();
            c.set(n.flow, (c.get(n.flow) ?? 0) + 1);
            counts.set(day, c);
        }
    }
    return [...counts]
        .sort(([a], [b]) => a - b)
        .map(([day, c]) => ({ day, flow: [...c].sort((a, b) => b[1] - a[1] || FLOWS.indexOf(b[0]) - FLOWS.indexOf(a[0]))[0][0] }));
}
