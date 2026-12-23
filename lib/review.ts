import { formatNumber, formatRangeLong, formatWeekdayLong, formatWeekdayShort } from "./format";
import { formatMoney } from "./money";
import { hm } from "./sleep";
import { litres } from "./water";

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
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** "Goal of 2.5 L" when every day had the same goal; a hot or active day has its own. */
export function waterGoal(w: ReviewWater): number | null {
  const goals = new Set(w.days.flatMap((d) => (d?.targetMl ? [d.targetMl] : [])));
  return goals.size === 1 ? [...goals][0]! : null;
}

/** A highlight as a headline and a line of detail. */
export function describeHighlight(h: ReviewHighlight, r: Review): { title: string; detail: string } {
  const before = r.current ? "the same days last week" : "the week before";
  switch (h.area) {
    case "habits": {
      const up = h.done * h.beforeCounted > h.beforeDone * h.counted;
      const same = h.counted === h.beforeCounted;
      const compared = same ? `${up ? "up" : "down"} from ${h.beforeDone} ${before}` : `after ${h.beforeDone} of ${h.beforeCounted} ${before}`;
      return {
        title: !up ? `${h.name} slipped` : h.done < h.counted ? `${h.name} went up` : h.counted === 7 ? `${h.name}, every day` : `${h.name}, every time`,
        detail: `${h.done} of ${h.counted} days, ${compared}`,
      };
    }
    case "sleep":
      return { title: `${hm(Math.abs(h.change))} ${h.change > 0 ? "more" : "less"} sleep a day`, detail: `${hm(h.averageMinutes)} on average, your goal is ${hm(h.goalMinutes)}` };
    case "water": {
      if (h.missed.length === 0) return { title: "Water goal met every day", detail: `${h.countedDays} of ${h.countedDays} days` };
      const goal = r.water && waterGoal(r.water);
      const days = h.missed.length > 4 ? `Met on ${h.countedDays - h.missed.length} of ${h.countedDays} days` : `${listOf(h.missed.map(formatWeekdayShort))} were under ${goal ? litres(goal) : "your goal"}`;
      return { title: `Water goal missed on ${h.missed.length} days`, detail: days };
    }
    case "tasks": {
      if (h.openCount === 0) return { title: "Every task done", detail: `${h.done} done, nothing left open` };
      const more = h.openCount - h.open.length;
      const names = h.open.map((t) => `${t.title} (${formatWeekdayShort(t.date)})`).join(", ");
      return { title: h.openCount === 1 ? "1 task is still open" : `${h.openCount} tasks are still open`, detail: more > 0 ? `${names} and ${more} more` : names };
    }
    case "money": {
      const currency = r.money?.currency ?? "INR";
      const less = h.change < 0;
      return {
        title: `Spent ${formatMoney(Math.abs(h.change), currency, { whole: true })} ${less ? "less" : "more"}`,
        detail: `${formatMoney(h.spent, currency, { whole: true })}, ${less ? "down" : "up"} ${Math.abs(h.percent)}% on ${before}`,
      };
    }
  }
}

/** "2 perfect days: Tuesday and Friday" */
export function perfectDaysLine(days: string[]): string {
  if (days.length === 0) return "No perfect days, and that’s fine";
  if (days.length === 7) return "Perfect every day";
  const names = days.length > 4 ? "" : `: ${listOf(days.map(formatWeekdayLong))}`;
  return days.length === 1 ? `1 perfect day${names}` : `${days.length} perfect days${names}`;
}

/** "14 done: 10 on time, 2 late, 2 with no date" */
export function tasksLine(t: ReviewTasks): string {
  if (t.done === 0) return "None done";
  const parts = [t.onTime && `${t.onTime} on time`, t.late && `${t.late} late`, t.undated && `${t.undated} with no date`].filter(Boolean);
  return `${t.done} done: ${parts.join(", ")}`;
}
