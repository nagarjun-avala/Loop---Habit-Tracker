import type { HabitTimer } from "@/lib/habit-timer";
import type { HabitColor, HabitIcon } from "./habit-look";
import type { RepeatRule, TaskRepeat } from "./repeat";

/** Where a habit sits in the day. "Anytime" habits have no set time. */
export type TimeOfDay = "Morning" | "Afternoon" | "Evening" | "Anytime";
/** The groups that go with an actual time. */
export type TimedGroup = Exclude<TimeOfDay, "Anytime">;

/**
 * How often a habit is expected. Weekdays are 0 = Sunday ... 6 = Saturday. "custom": on the days a repeat rule lands on (every 2 days,
 * every 2 weeks on Sunday, the 1st and 15th, once a year).
 */
export type Schedule = { type: "daily" } | { type: "days"; days: number[] } | { type: "weekly"; times: number } | { type: "custom"; repeat: RepeatRule };

/** A count goal, like 8 glasses. */
export interface Goal {
  target: number;
  unit: string | null;
  /** Timed: the target is minutes, counted by a timer (lib/habit-timer.ts). */
  timed?: boolean;
}

export interface Habit {
  id: string;
  name: string;
  /** Display time like "7:30 AM", or null for an Anytime habit. */
  time: string | null;
  group: TimeOfDay;
  streak: number;
  /** last 7 days, oldest first */
  history: boolean[];
  done: boolean;
  schedule: Schedule;
  /** Expected on the day shown (a selected-days habit on one of its days; an "N a week" habit with no slack left). */
  due: boolean;
  /** What `streak` counts: days, or weeks for "N a week" habits. */
  streakUnit: "day" | "week";
  /** "N a week" habits: check-ins so far this week, and the target. */
  weekDone?: number;
  weekTarget?: number;
  /** Percent done over the last 7 days among days that counted; null if none did. */
  rate7: number | null;
  /** Count goal, or null for a plain done/not-done habit. */
  goal: Goal | null;
  /** Count habits: how far the day shown got. */
  amount: number;
  /** Timed habits: the day's timer, or null when it was never started (or the day was set by hand). */
  timer: HabitTimer | null;
  /** Skipped on the day shown (on its own, or during a break): not expected, and not a miss. */
  skipped: boolean;
  /** Paused by a break on the day shown (also when it was done anyway). */
  onBreak: boolean;
  /** A note on the day shown, or null. */
  note: string | null;
  /** Place in the user's own order (lowest first), or null if never put in order. */
  position: number | null;
  /** Icon the user picked, or null for none (the name's first letter is shown). */
  icon: HabitIcon | null;
  /** Colour the user picked, or null for the neutral colour. */
  color: HabitColor | null;
  /** Its own reminder times, 24-hour "HH:mm" sorted. Empty: none (it is in the daily reminder email). */
  reminders: string[];
  /** "build": something to do. "break": something to stay away from, where `done` means clean (no slip) on the day shown. */
  kind: HabitKind;
  /** Habits to break: the first clean day "YYYY-MM-DD". Null for habits to build. */
  cleanSince: string | null;
  /** Habits to break: a slip was logged on the day shown. */
  slipped: boolean;
}

export type HabitKind = "build" | "break";

export interface DaySummary {
  label: string;
  date: number;
  isoDate?: string;
  /** completion %, null for future days */
  percent: number | null;
  /** How many habits counted that day; 0 means nothing was expected (a rest day). */
  total?: number;
  isToday?: boolean;
}

/** A to-do: one-off or repeating. Tasks never count toward habit percentages or streaks. */
export interface Task {
  id: string;
  title: string;
  /** Due day "YYYY-MM-DD", or null for no date. */
  date: string | null;
  /** 24-hour "HH:mm", or null. */
  time: string | null;
  repeat: TaskRepeat | null;
  /** "Every 3 days", or null. */
  repeatLabel: string | null;
  /** Finished for good (a one-off ticked, or a repeat that ran out). */
  done: boolean;
  /** The day it was last ticked, or null. A repeating task ticked today is open again on its next date. */
  lastDoneOn: string | null;
  doneCount: number;
  createdAt: string;
}

/** One tick of a task, for the Done list and past days. */
export interface TaskTick {
  id: string;
  taskId: string;
  title: string;
  doneOn: string;
  due: string | null;
  repeating: boolean;
}
