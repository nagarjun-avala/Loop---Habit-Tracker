// Mirrors loop-server/src/lib/repeat.ts (the server decides; this is for previews and labels). Keep the two in step.
import { currentLanguage, msg, msgs, tr } from "@/lib/i18n";
import { monthName, weekdayName, weekdayShort } from "@/lib/format";

const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const weekdayOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const startOfWeek = (date: string, weekStartsOn: number) => addDays(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));

/**
 * A repeat rule, shared by repeating tasks and "Custom" habits. Dates are local calendar days, "YYYY-MM-DD".
 *  - day:   every N days from `start`
 *  - week:  every N weeks (counted from the week `start` is in) on the listed weekdays (0 = Sunday ... 6 = Saturday)
 *  - month: every N months (counted from `start`'s month) on certain days of the month, on the nth weekday (third Saturday,
 *           last Friday), or on the last day of the month. A day past the end of a short month falls on its last day.
 *  - year:  every N years on `start`'s month and day (29 February falls on the 28th in other years)
 * Nothing happens before `start`.
 */
export type RepeatUnit = "day" | "week" | "month" | "year";

export type MonthlyOn =
  | { kind: "days"; days: number[] }
  /** nth: 1-4, or -1 for the last one in the month. */
  | { kind: "weekday"; nth: number; weekday: number }
  | { kind: "last" };

export interface RepeatRule {
  unit: RepeatUnit;
  every: number;
  start: string;
  /** week only: at least one. Left out: `start`'s weekday. */
  weekdays?: number[];
  /** month only. Left out: `start`'s day of the month. */
  monthly?: MonthlyOn;
}

export const MAX_EVERY = 99;
export const UNITS: readonly RepeatUnit[] = ["day", "week", "month", "year"];

const parse = (date: string) => date.split("-").map(Number) as [number, number, number];
const make = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const daysBetween = (from: string, to: string) => {
  const [a, b, c] = parse(from);
  const [x, y, z] = parse(to);
  return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86_400_000);
};
const monthIndex = (date: string) => {
  const [y, m] = parse(date);
  return y * 12 + (m - 1);
};
const fromMonthIndex = (i: number): [number, number] => [Math.floor(i / 12), (i % 12) + 1];

const weekdaysOf = (r: RepeatRule) => (r.weekdays && r.weekdays.length > 0 ? r.weekdays : [weekdayOf(r.start)]);
const monthlyOf = (r: RepeatRule): MonthlyOn => r.monthly ?? { kind: "days", days: [parse(r.start)[2]] };

/** The days of month y-m the monthly rule lands on, sorted. */
function monthDays(on: MonthlyOn, y: number, m: number): number[] {
  const dim = daysInMonth(y, m);
  if (on.kind === "last") return [dim];
  if (on.kind === "days") return [...new Set(on.days.map((d) => Math.min(d, dim)))].sort((a, b) => a - b);
  const firstWd = weekdayOf(make(y, m, 1));
  const first = 1 + ((on.weekday - firstWd + 7) % 7);
  if (on.nth === -1) {
    let d = first;
    while (d + 7 <= dim) d += 7;
    return [d];
  }
  const d = first + (on.nth - 1) * 7;
  return d <= dim ? [d] : [];
}

/** The day in year y the yearly rule lands on. */
function yearDay(r: RepeatRule, y: number): string {
  const [, m, d] = parse(r.start);
  return make(y, m, Math.min(d, daysInMonth(y, m)));
}

/** Does the rule land on `date`? `weekStartsOn` decides where the weeks of an every-N-weeks rule begin. */
export function occursOn(r: RepeatRule, date: string, weekStartsOn = 1): boolean {
  if (date < r.start) return false;
  const [y, m, d] = parse(date);
  switch (r.unit) {
    case "day":
      return daysBetween(r.start, date) % r.every === 0;
    case "week": {
      if (!weekdaysOf(r).includes(weekdayOf(date))) return false;
      const weeks = daysBetween(startOfWeek(r.start, weekStartsOn), startOfWeek(date, weekStartsOn)) / 7;
      return weeks % r.every === 0;
    }
    case "month":
      return (monthIndex(date) - monthIndex(r.start)) % r.every === 0 && monthDays(monthlyOf(r), y, m).includes(d);
    case "year":
      return (y - parse(r.start)[0]) % r.every === 0 && yearDay(r, y) === date;
  }
}

/** The first day on or after `from` the rule lands on. Null only if there is none within ~100 years (it always has one). */
export function nextOn(r: RepeatRule, from: string, weekStartsOn = 1): string | null {
  const at = from < r.start ? r.start : from;
  switch (r.unit) {
    case "day": {
      const n = daysBetween(r.start, at);
      return addDays(r.start, Math.ceil(n / r.every) * r.every);
    }
    case "week": {
      for (let i = 0, d = at; i <= 7 * r.every + 7; i++, d = addDays(d, 1)) if (occursOn(r, d, weekStartsOn)) return d;
      return null;
    }
    case "month": {
      const s = monthIndex(r.start);
      const on = monthlyOf(r);
      for (let i = monthIndex(at); i <= monthIndex(at) + MAX_EVERY * 12 + 24; i++) {
        if ((i - s) % r.every !== 0) continue;
        const [y, m] = fromMonthIndex(i);
        for (const d of monthDays(on, y, m)) {
          const date = make(y, m, d);
          if (date >= at) return date;
        }
      }
      return null;
    }
    case "year": {
      const sy = parse(r.start)[0];
      for (let y = parse(at)[0]; y <= parse(at)[0] + MAX_EVERY + 1; y++) {
        if ((y - sy) % r.every !== 0) continue;
        const date = yearDay(r, y);
        if (date >= at) return date;
      }
      return null;
    }
  }
}

/** The last day strictly before `before` the rule lands on, or null if none (nothing before `start`). */
export function prevOn(r: RepeatRule, before: string, weekStartsOn = 1): string | null {
  const at = addDays(before, -1);
  if (at < r.start) return null;
  switch (r.unit) {
    case "day": {
      const n = daysBetween(r.start, at);
      return addDays(r.start, Math.floor(n / r.every) * r.every);
    }
    case "week": {
      for (let i = 0, d = at; i <= 7 * r.every + 7 && d >= r.start; i++, d = addDays(d, -1)) if (occursOn(r, d, weekStartsOn)) return d;
      return null;
    }
    case "month": {
      const s = monthIndex(r.start);
      const on = monthlyOf(r);
      for (let i = monthIndex(at); i >= s; i--) {
        if ((i - s) % r.every !== 0) continue;
        const [y, m] = fromMonthIndex(i);
        const days = monthDays(on, y, m);
        for (let k = days.length - 1; k >= 0; k--) {
          const date = make(y, m, days[k]!);
          if (date <= at && date >= r.start) return date;
        }
      }
      return null;
    }
    case "year": {
      const sy = parse(r.start)[0];
      for (let y = parse(at)[0]; y >= sy; y--) {
        if ((y - sy) % r.every !== 0) continue;
        const date = yearDay(r, y);
        if (date <= at && date >= r.start) return date;
      }
      return null;
    }
  }
}

/** The next `n` days the rule lands on, from `from` (inclusive). */
export function upcoming(r: RepeatRule, from: string, n: number, weekStartsOn = 1): string[] {
  const out: string[] = [];
  let d: string | null = from;
  while (out.length < n && d) {
    d = nextOn(r, d, weekStartsOn);
    if (!d) break;
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

/** `date` plus `n` units, clamping to the end of a short month (31 Jan + 1 month = 28 Feb). For "count from when I finish". */
export function addUnits(date: string, n: number, unit: RepeatUnit): string {
  if (unit === "day") return addDays(date, n);
  if (unit === "week") return addDays(date, n * 7);
  const [y, m, d] = parse(date);
  const i = y * 12 + (m - 1) + (unit === "month" ? n : n * 12);
  const [ny, nm] = fromMonthIndex(i);
  return make(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/** Most calendar days between two days a rule lands on, for how far back a streak can reach. */
export function maxGapDays(r: RepeatRule): number {
  if (r.unit === "day") return r.every;
  if (r.unit === "week") return r.every * 7 + 6;
  if (r.unit === "month") return r.every * 31 + 31;
  return r.every * 366 + 1;
}

const NTH = ["", ...msgs("first", "second", "third", "fourth")];
/** "19th"; Hindi and Telugu use the plain number and the sentence around it says the rest. */
export const ordinal = (n: number) => {
  if (currentLanguage() !== "en") return String(n);
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
};

const listWords = (xs: string[]) => (xs.length <= 1 ? xs.join("") : tr("{list} and {last}", { list: xs.slice(0, -1).join(", "), last: xs[xs.length - 1]! }));

/** "Every day", "Every 2 weeks". */
export function describeEvery({ unit, every }: Pick<RepeatRule, "unit" | "every">): string {
  switch (unit) {
    case "day":
      return every === 1 ? tr("Every day") : tr("Every {n} days", { n: every });
    case "week":
      return every === 1 ? tr("Every week") : tr("Every {n} weeks", { n: every });
    case "month":
      return every === 1 ? tr("Every month") : tr("Every {n} months", { n: every });
    case "year":
      return every === 1 ? tr("Every year") : tr("Every {n} years", { n: every });
  }
}

/** Plain words: "Every day", "Every 2 weeks on Sun", "Every month on the third Saturday", "Every year on 5 January". */
export function describeRepeat(r: RepeatRule): string {
  const every = describeEvery(r);
  switch (r.unit) {
    case "day":
      return every;
    case "week": {
      const days = [...weekdaysOf(r)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      const sameAs = (list: number[]) => list.length === days.length && list.every((d) => days.includes(d));
      if (r.every === 1 && sameAs([1, 2, 3, 4, 5])) return tr("Every weekday");
      if (r.every === 1 && days.length === 7) return tr("Every day");
      return tr("{every} on {days}", { every, days: days.map(weekdayShort).join(", ") });
    }
    case "month": {
      const on = monthlyOf(r);
      if (on.kind === "last") return tr("{every} on the last day", { every });
      if (on.kind === "weekday") return tr("{every} on the {nth} {weekday}", { every, nth: on.nth === -1 ? tr("last") : tr(NTH[on.nth]!), weekday: weekdayName(on.weekday) });
      return tr("{every} on the {days}", { every, days: listWords([...on.days].sort((a, b) => a - b).map(ordinal)) });
    }
    case "year": {
      const [, m, d] = parse(r.start);
      return tr("{every} on {day} {month}", { every, day: d, month: monthName(m - 1) });
    }
  }
}


// ---------- tasks ----------

/** When a repeating task stops. */
export type RepeatEnds = { type: "never" } | { type: "on"; date: string } | { type: "after"; count: number };

/** How a task repeats. `fromDone`: the next date is counted from the day it's done, not from the calendar. */
export interface TaskRepeat {
  rule: RepeatRule;
  ends: RepeatEnds;
  fromDone: boolean;
}

export function describeTaskRepeat(r: TaskRepeat): string {
  if (r.fromDone) return tr("{every} after done", { every: describeEvery(r.rule) });
  return describeRepeat(r.rule);
}

/** The quick choices in the Repeat menu, worked out from the task's date. */
export type RepeatPreset = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom";

export function presetRule(preset: Exclude<RepeatPreset, "none" | "custom">, date: string): RepeatRule {
  const [, , d] = parse(date);
  switch (preset) {
    case "daily":
      return { unit: "day", every: 1, start: date };
    case "weekdays":
      return { unit: "week", every: 1, start: date, weekdays: [1, 2, 3, 4, 5] };
    case "weekly":
      return { unit: "week", every: 1, start: date, weekdays: [weekdayOf(date)] };
    case "monthly":
      return { unit: "month", every: 1, start: date, monthly: { kind: "days", days: [d] } };
    case "yearly":
      return { unit: "year", every: 1, start: date };
  }
}

/** Menu labels: "Every week on Saturday", "Every month on the 19th", "Every year on 19 December". */
export function presetLabel(preset: RepeatPreset, date: string | null): string {
  if (preset === "none") return tr("Doesn’t repeat");
  if (preset === "custom") return tr("Custom…");
  if (preset === "daily") return tr("Every day");
  if (preset === "weekdays") return tr("Every weekday (Mon–Fri)");
  if (!date) return { weekly: tr("Every week"), monthly: tr("Every month"), yearly: tr("Every year") }[preset];
  const [, m, d] = parse(date);
  if (preset === "weekly") return tr("{every} on {days}", { every: tr("Every week"), days: weekdayName(weekdayOf(date)) });
  if (preset === "monthly") return tr("{every} on the {days}", { every: tr("Every month"), days: ordinal(d) });
  return tr("{every} on {day} {month}", { every: tr("Every year"), day: d, month: monthName(m - 1) });
}

const sameRule = (a: RepeatRule, b: RepeatRule) => describeRepeat(a) === describeRepeat(b) && a.every === b.every && a.unit === b.unit;

/** Which quick choice a task's repeat is, or "custom" when it is anything else. */
export function presetOf(repeat: TaskRepeat | null, date: string | null): RepeatPreset {
  if (!repeat) return "none";
  if (!date || repeat.fromDone || repeat.ends.type !== "never") return "custom";
  for (const p of ["daily", "weekdays", "weekly", "monthly", "yearly"] as const) if (sameRule(repeat.rule, presetRule(p, date))) return p;
  return "custom";
}

export const NTH_LABELS: { value: number; label: string }[] = [
  { value: 1, label: msg("First") },
  { value: 2, label: msg("Second") },
  { value: 3, label: msg("Third") },
  { value: 4, label: msg("Fourth") },
  { value: -1, label: msg("Last") },
];
