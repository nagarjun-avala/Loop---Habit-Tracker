import type { Habit } from "./types";

/** A timed habit's timer on the day shown. Nothing ticks here: how far it is comes from the clock (secondsOf). */
export interface HabitTimer {
  running: boolean;
  /** Seconds counted at `at`. */
  seconds: number;
  /** It stops by itself at this many seconds: the goal, or more after "5 more minutes". */
  target: number;
  /** This device's clock when `seconds` was true, so a clock that is wrong doesn't matter. */
  at: number;
}

export type TimerDto = Omit<HabitTimer, "at">;

/** What "5 more minutes" adds. */
export const MORE_MINUTES = 5;
/** Longest goal, in minutes (the API refuses more). */
export const MAX_TIMED_MINUTES = 480;
/** The minutes offered in the habit form; any other number can be typed. */
export const MINUTE_CHOICES = [5, 10, 20, 30, 45, 60];

export const timerFromDto = (t: TimerDto | null | undefined): HabitTimer | null => (t ? { ...t, at: Date.now() } : null);

export const secondsOf = (t: HabitTimer, now = Date.now()) => (t.running ? Math.min(t.target, t.seconds + Math.max(0, Math.floor((now - t.at) / 1000))) : t.seconds);

export const hasEnded = (t: HabitTimer, now?: number) => secondsOf(t, now) >= t.target;

/** "12:34", or "1:02:03" from an hour up. */
export function clockText(seconds: number) {
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Seconds the day has so far, with or without a timer. */
export const secondsToday = (h: Habit) => (h.timer ? secondsOf(h.timer) : h.amount * 60);

export const paused = (t: HabitTimer): HabitTimer => ({ ...t, running: false, seconds: secondsOf(t), at: Date.now() });

/** Start, or go on from where the day got to. */
export function started(h: Habit): HabitTimer {
  const seconds = secondsToday(h);
  const goal = (h.goal?.target ?? 0) * 60;
  const target = h.timer && h.timer.target > seconds ? h.timer.target : goal > seconds ? goal : seconds + MORE_MINUTES * 60;
  return { running: true, seconds, target, at: Date.now() };
}

/** 5 more minutes: a running or paused timer ends later; one that has ended (or a habit that is done) runs on. */
export function extended(h: Habit): HabitTimer {
  const seconds = secondsToday(h);
  const t = h.timer;
  if (t && !hasEnded(t)) return { ...t, seconds, target: t.target + MORE_MINUTES * 60, at: Date.now() };
  return { running: true, seconds, target: seconds + MORE_MINUTES * 60, at: Date.now() };
}

/** The habit with this timer, before the server answers. */
export const withTimer = (h: Habit, timer: HabitTimer): Habit => ({ ...h, timer, skipped: false, amount: Math.max(h.amount, Math.floor(secondsOf(timer) / 60)) });
