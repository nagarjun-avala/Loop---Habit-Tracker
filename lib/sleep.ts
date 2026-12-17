// Sleep tracking: API shapes and display helpers. The rules are checked on the server (loop-server src/lib/sleep.ts); the app
// repeats the simple ones so the form can say what's wrong before saving.

export type SleepKind = "Night" | "Nap";

export const MAX_SLEEPS_PER_DAY = 4;
export const MIN_SLEEP_MINUTES = 10;
export const MAX_SLEEP_MINUTES = 16 * 60;
export const MIN_SLEEP_GOAL = 5 * 60;
export const MAX_SLEEP_GOAL = 12 * 60;

export interface SleepEntry {
  id: string;
  date: string;
  kind: SleepKind;
  minutes: number;
  /** "HH:mm", only for sleeps logged as a range. */
  start: string | null;
  end: string | null;
  crossesMidnight: boolean;
}

export interface SleepDay {
  date: string;
  isToday: boolean;
  /** Whether the fuller analytics are open to this account. */
  pro: boolean;
  entries: SleepEntry[];
  totalMinutes: number;
  nightMinutes: number;
  napMinutes: number;
  maxEntries: number;
  nextKind: SleepKind;
  goalMinutes: number;
  customGoalMinutes: number | null;
  suggestedGoalMinutes: number | null;
}

export interface SleepGoal {
  goalMinutes: number;
  customGoalMinutes: number | null;
  suggestedGoalMinutes: number | null;
}

export interface SleepStats {
  pro: boolean;
  rangeDays: number;
  goalMinutes: number;
  days: { date: string; nightMinutes: number; napMinutes: number; logged: boolean }[];
  averageMinutes: number | null;
  previousAverageMinutes: number | null;
  loggedDays: number;
  goalMet: number;
  bedtime: string | null;
  wakeTime: string | null;
  nights: { date: string; from: number; to: number }[];
  byWeekday: (number | null)[];
  weekdayAverage: number | null;
  weekendAverage: number | null;
  napDays: number;
  usualNapMinutes: number | null;
  longestNight: { date: string; minutes: number } | null;
  shortestNight: { date: string; minutes: number } | null;
  debt7: number | null;
  debt14: number | null;
  bedtimeSpread: number | null;
  habitsAfterFull: number | null;
  habitsAfterShort: number | null;
}

/** 450 -> "7h 30m", 480 -> "8h", 45 -> "45m". */
export function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
}

/** The same, spelled for sentences: "7 h 30 m". */
export const hmSpaced = (min: number) => hm(min).replace(/(\d)([hm])/g, "$1 $2");

/** Minutes between two "HH:mm" times, across midnight when the end is not after the start. */
export function rangeMinutes(start: string, end: string): number {
  const toMin = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  const s = toMin(start);
  const e = toMin(end);
  return e > s ? e - s : e + 24 * 60 - s;
}

export const crossesMidnight = (start: string, end: string) => end <= start;

/** "14:05" -> "2:05 PM" */
export function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "23:15" -> "11:15pm", for tight rows. */
export const shortTime = (hhmm: string) => to12h(hhmm).replace(" AM", "am").replace(" PM", "pm");
