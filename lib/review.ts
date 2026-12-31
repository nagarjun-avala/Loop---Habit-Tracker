import { formatNumber, formatRangeLong, formatWeekdayLong, formatWeekdayShort } from "./format";
import { formatMoney } from "./money";
import { hm } from "./sleep";
import { litres } from "./water";
import { tr, trn } from "@/lib/i18n";

// The weekly review: the shapes the API sends (loop-server src/lib/review.ts) and how its highlights are worded.

export const MAX_FOCUS = 200;

export type ReviewHighlight =
  | { area: "habits"; id: string; name: string; done: number; counted: number; beforeDone: number; beforeCounted: number }
  | { area: "sleep"; averageMinutes: number; change: number; goalMinutes: number }
  | { area: "water"; countedDays: number; missed: string[] }
  | { area: "tasks"; done: number; open: { title: string; date: string }[]; openCount: number }
  | { area: "money"; spent: number; change: number; percent: number };

export interface ReviewHabits {
  percent: number | null;
  delta: number | null;
  done: number;
  counted: number;
  perfectDays: string[];
  /** One cell a day: null when the habit wasn't expected, or the day is still open. */
  rows: { id: string; name: string; icon: string | null; color: string | null; days: ("done" | "missed" | null)[]; done: number; counted: number }[];
}
export interface ReviewSleep {
  goalMinutes: number;
  averageMinutes: number;
  delta: number | null;
  loggedDays: number;
  goalMet: number;
  days: (number | null)[];
}
export interface ReviewWater {
  averageMl: number | null;
  delta: number | null;
  countedDays: number;
  goalMet: number;
  days: ({ totalMl: number; targetMl: number | null } | null)[];
}
export interface ReviewMood {
  average: number;
  delta: number | null;
  loggedDays: number;
  days: (number | null)[];
}
export interface ReviewTasks {
  done: number;
  delta: number | null;
  onTime: number;
  late: number;
  undated: number;
  /** At most five; `openCount` is all of them. */
  open: { id: string; title: string; date: string }[];
  openCount: number;
}
export interface ReviewMoney {
  currency: string;
  /** Minor units, like every amount here. */
  spent: number;
  income: number;
  previousSpent: number | null;
  days: number[];
  top: { key: string; amount: number }[];
  otherAmount: number;
}

/** GET /review. A part is null when nothing was logged for it that week. */
export interface Review {
  week: string;
  to: string;
  /** The week isn't over: figures are "so far", compared with the same days of the week before. */
  current: boolean;
  days: string[];
  habits: ReviewHabits | null;
  sleep: ReviewSleep | null;
  water: ReviewWater | null;
  mood: ReviewMood | null;
  tasks: ReviewTasks | null;
  money: ReviewMoney | null;
  good: ReviewHighlight[];
  watch: ReviewHighlight[];
  hasData: boolean;
  previousWeek: string | null;
  nextWeek: string | null;
  focus: ReviewFocus;
}

export interface ReviewFocus {
  /** The week it is for. */
  week: string;
  editable: boolean;
  text: string | null;
  /** What was written for the week before that. */
  before: string | null;
}

/** GET /review/today */
export interface ReviewToday {
  card: {
    week: string;
    to: string;
    habits: { percent: number | null; delta: number | null } | null;
    sleep: { averageMinutes: number; delta: number | null } | null;
    tasks: { done: number; delta: number | null } | null;
  } | null;
  focus: { week: string; text: string } | null;
}

/** "+6" / "−6" / "0", with a real minus sign. `show` writes the size. */
export const signed = (n: number, show: (abs: number) => string = (abs) => formatNumber(abs)) => (n > 0 ? `+${show(n)}` : n < 0 ? `−${show(-n)}` : show(0));

export const reviewTitle = (r: { week: string; to: string }) => formatRangeLong(r.week, r.to);

/** "Wed, Sat and Sun" */
export function listOf(items: string[]): string {
  return items.length < 2 ? (items[0] ?? "") : tr("{list} and {last}", { list: items.slice(0, -1).join(", "), last: items[items.length - 1]! });
}

/** "Goal of 2.5 L" when every day had the same goal; a hot or active day has its own. */
export function waterGoal(w: ReviewWater): number | null {
  const goals = new Set(w.days.flatMap((d) => (d?.targetMl ? [d.targetMl] : [])));
  return goals.size === 1 ? [...goals][0]! : null;
}

/** A highlight as a headline and a line of detail. */
export function describeHighlight(h: ReviewHighlight, r: Review): { title: string; detail: string } {
  switch (h.area) {
    case "habits": {
      const up = h.done * h.beforeCounted > h.beforeDone * h.counted;
      const same = h.counted === h.beforeCounted;
      const v = { before: h.beforeDone, total: h.beforeCounted };
      // a week still going on is compared with the same days of the week before
      const compared = !same
        ? r.current ? tr("after {before} of {total} the same days last week", v) : tr("after {before} of {total} the week before", v)
        : up
          ? r.current ? tr("up from {before} the same days last week", v) : tr("up from {before} the week before", v)
          : r.current ? tr("down from {before} the same days last week", v) : tr("down from {before} the week before", v);
      return {
        title: !up ? tr("{name} slipped", { name: h.name }) : h.done < h.counted ? tr("{name} went up", { name: h.name }) : h.counted === 7 ? tr("{name}, every day", { name: h.name }) : tr("{name}, every time", { name: h.name }),
        detail: `${tr("{done} of {total} days", { done: h.done, total: h.counted })}, ${compared}`,
      };
    }
    case "sleep":
      return { title: h.change > 0 ? tr("{time} more sleep a day", { time: hm(h.change) }) : tr("{time} less sleep a day", { time: hm(-h.change) }), detail: tr("{average} on average, your goal is {goal}", { average: hm(h.averageMinutes), goal: hm(h.goalMinutes) }) };
    case "water": {
      if (h.missed.length === 0) return { title: tr("Water goal met every day"), detail: tr("{done} of {total} days", { done: h.countedDays, total: h.countedDays }) };
      const goal = r.water && waterGoal(r.water);
      const days = h.missed.length > 4 ? tr("Met on {done} of {total} days", { done: h.countedDays - h.missed.length, total: h.countedDays }) : goal ? tr("{days} were under {goal}", { days: listOf(h.missed.map(formatWeekdayShort)), goal: litres(goal) }) : tr("{days} were under your goal", { days: listOf(h.missed.map(formatWeekdayShort)) });
      return { title: tr("Water goal missed on {n} days", { n: h.missed.length }), detail: days };
    }
    case "tasks": {
      if (h.openCount === 0) return { title: tr("Every to-do done"), detail: tr("{done} done, nothing left open", { done: h.done }) };
      const more = h.openCount - h.open.length;
      const names = h.open.map((t) => `${t.title} (${formatWeekdayShort(t.date)})`).join(", ");
      return { title: trn(h.openCount, "{n} to-do is still open", "{n} to-dos are still open"), detail: more > 0 ? tr("{names} and {more} more", { names, more }) : names };
    }
    case "money": {
      const currency = r.money?.currency ?? "INR";
      const less = h.change < 0;
      const amount = formatMoney(Math.abs(h.change), currency, { whole: true });
      const v = { spent: formatMoney(h.spent, currency, { whole: true }), percent: Math.abs(h.percent) };
      return {
        title: less ? tr("Spent {amount} less", { amount }) : tr("Spent {amount} more", { amount }),
        detail: less
          ? r.current ? tr("{spent}, down {percent}% on the same days last week", v) : tr("{spent}, down {percent}% on the week before", v)
          : r.current ? tr("{spent}, up {percent}% on the same days last week", v) : tr("{spent}, up {percent}% on the week before", v),
      };
    }
  }
}

/** "2 perfect days: Tuesday and Friday" */
export function perfectDaysLine(days: string[]): string {
  if (days.length === 0) return tr("No perfect days, and that’s fine");
  if (days.length === 7) return tr("Perfect every day");
  const count = trn(days.length, "{n} perfect day", "{n} perfect days");
  return days.length > 4 ? count : `${count}: ${listOf(days.map(formatWeekdayLong))}`;
}

/** "14 done: 10 on time, 2 late, 2 with no date" */
export function tasksLine(t: ReviewTasks): string {
  if (t.done === 0) return tr("None done");
  const parts = [t.onTime && tr("{n} on time", { n: t.onTime }), t.late && tr("{n} late", { n: t.late }), t.undated && tr("{n} with no date", { n: t.undated })].filter(Boolean);
  return `${tr("{n} done", { n: t.done })}: ${parts.join(", ")}`;
}
