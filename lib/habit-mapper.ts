import type { HabitDto } from "@/lib/api-types";
import { colorFrom, iconFrom } from "@/lib/habit-look";
import { formatTimeInput } from "@/lib/time";
import { timerFromDto } from "@/lib/habit-timer";
import type { Habit } from "@/lib/types";

/** Server habit -> what the UI shows (24-hour "HH:mm" becomes "7:30 AM"). */
export const habitFromDto = (d: HabitDto): Habit => ({
  id: d.id,
  name: d.name,
  group: d.group,
  time: d.time ? formatTimeInput(d.time) : null,
  streak: d.streak,
  history: d.history,
  done: d.done,
  schedule: d.schedule,
  due: d.due,
  streakUnit: d.streakUnit,
  weekDone: d.weekDone,
  weekTarget: d.weekTarget,
  rate7: d.rate7,
  goal: d.goal ?? null,
  amount: d.amount ?? (d.done ? 1 : 0),
  timer: timerFromDto(d.timer),
  skipped: d.skipped ?? false,
  onBreak: d.onBreak ?? false,
  note: d.note ?? null,
  position: d.position ?? null,
  icon: iconFrom(d.icon),
  color: colorFrom(d.color),
  reminders: d.reminders ?? [],
  kind: d.kind ?? "build",
  cleanSince: d.cleanSince ?? null,
  slipped: d.slipped ?? false,
});

/** What the UI shows the instant you log a slip on a habit to break, or take it back. */
export function slippedOptimistically(h: Habit, slip: boolean): Habit {
  return { ...h, slipped: slip, done: !slip, amount: slip ? 0 : 1, streak: slip ? 0 : h.streak };
}

/**
 * What the UI shows the instant you tick a box, before the server answers (it then replaces this with the real numbers).
 * Streaks of non-daily habits are left alone because they can't be guessed from one tick.
 */
export function toggledOptimistically(h: Habit, next: boolean): Habit {
  const step = next ? 1 : -1;
  return {
    ...h,
    done: next,
    timer: null, // a day set by hand has no timer; its minutes are the amount
    skipped: h.onBreak && !next, // doing it anyway replaces a skip; unticking leaves the day expected, unless a break pauses it
    // ticking a count habit fills it to its goal; unticking empties it
    amount: h.goal ? (next ? Math.max(h.amount, h.goal.target) : 0) : next ? 1 : 0,
    streak: h.schedule.type === "daily" ? Math.max(0, h.streak + step) : h.streak,
    weekDone: h.weekDone === undefined ? undefined : Math.max(0, h.weekDone + step),
  };
}

/** What the UI shows the instant you change a count habit's amount. */
export function withAmount(h: Habit, amount: number): Habit {
  if (!h.goal) return h;
  const done = amount >= h.goal.target;
  return done === h.done ? { ...h, amount, timer: null } : { ...toggledOptimistically(h, done), amount };
}

/** What the UI shows the instant you skip a day or take the skip back. */
export function skippedOptimistically(h: Habit, skip: boolean): Habit {
  if (!skip) return { ...h, skipped: false, due: h.schedule.type === "daily" ? true : h.due };
  const cleared = h.done ? toggledOptimistically(h, false) : h;
  return { ...cleared, skipped: true, due: false, amount: 0, timer: null };
}
