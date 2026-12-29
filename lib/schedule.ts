import type { Habit, Schedule } from "@/lib/types";
import { weekdayShort } from "@/lib/format";
import { describeRepeat } from "@/lib/repeat";
import { tr, trn } from "@/lib/i18n";

export const DAILY: Schedule = { type: "daily" };
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKEND = [6, 0];

export const dayName = weekdayShort;

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((d) => b.includes(d));

/** Weekdays in the order a week is shown (e.g. Monday first), for the day picker. */
export const orderedDays = (weekStartsOn: number) => Array.from({ length: 7 }, (_, i) => (weekStartsOn + i) % 7);

/** "Every day", "Weekdays", "Mon, Wed, Fri", "3 times a week" */
export function describeSchedule(s: Schedule): string {
  if (s.type === "daily") return tr("Every day");
  if (s.type === "weekly") return s.times === 1 ? tr("Once a week") : tr("{n} times a week", { n: s.times });
  if (s.type === "custom") return describeRepeat(s.repeat);
  if (sameDays(s.days, WEEKDAYS)) return tr("Weekdays");
  if (sameDays(s.days, WEEKEND)) return tr("Weekends");
  return [...s.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => dayName(d)).join(", "); // Monday first
}

/** What a goal is counted in: "glasses", "min" for a timed one, or nothing. */
export const unitText = (g: { unit?: string | null; timed?: boolean }) => (g.timed ? tr("min") : (g.unit ?? ""));

/** A goal: "8 glasses", "20 min", or just "8". */
export const goalText = (g: { target: number | string; unit?: string | null; timed?: boolean }) => [g.target, unitText(g)].filter(Boolean).join(" ");

/** "12 day streak" / "3 week streak" / "No streak". A custom habit counts its own days in a row: "4 in a row". */
export const streakLabel = (h: Pick<Habit, "streak" | "streakUnit"> & { schedule?: Schedule; kind?: Habit["kind"] }) =>
  h.kind === "break" ? trn(h.streak, "{n} day clean", "{n} days clean") :
  h.streak <= 0 ? tr("No streak") : h.schedule?.type === "custom" ? tr("{n} in a row", { n: h.streak }) : h.streakUnit === "week" ? tr("{n} week streak", { n: h.streak }) : tr("{n} day streak", { n: h.streak });

/** Does this habit count on the day shown? (expected, or done anyway) */
export const counts = (h: Pick<Habit, "due" | "done">) => h.due || h.done;

/** A selected-days habit on a day it isn't scheduled, and not done: shown dimmed under "Not scheduled". */
export const isRestDay = (h: Pick<Habit, "schedule" | "due" | "done" | "skipped">) => (h.schedule.type === "days" || h.schedule.type === "custom") && !h.due && !h.done && !h.skipped;
