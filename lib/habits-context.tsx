"use client";

import * as React from "react";
import { api } from "@/lib/api";
import type { HabitDto } from "@/lib/api-types";
import type { HabitColor, HabitIcon } from "@/lib/habit-look";
import { notify } from "@/lib/notify";
import { useSettings, type LoadStatus } from "@/lib/settings-context";
import { hasEnded, paused, secondsOf, started, withTimer, type HabitTimer } from "@/lib/habit-timer";
import { habitFromDto, skippedOptimistically, slippedOptimistically, toggledOptimistically, withAmount } from "@/lib/habit-mapper";
import { parseDisplayTime } from "@/lib/time";
import type { Goal, Habit, HabitKind, Schedule, TimeOfDay } from "@/lib/types";
import { tr } from "@/lib/i18n";

export interface NewHabit {
  name: string;
  group: TimeOfDay;
  /** "HH:mm", or null for an Anytime habit */
  time: string | null;
  schedule: Schedule;
  /** A count goal, or null for done/not-done. Left out on an edit: unchanged. */
  goal?: Goal | null;
  /** Null for none. Left out on an edit: unchanged. */
  icon?: HabitIcon | null;
  color?: HabitColor | null;
  /** Its own reminder times, 24-hour "HH:mm". Empty: none. Left out on an edit: unchanged. */
  reminders?: string[];
  /** "build" (default) or "break". Only when adding: it can't change later. */
  kind?: HabitKind;
  /** Habits to break: the first clean day "YYYY-MM-DD". */
  cleanSince?: string;
}

interface HabitsContextValue {
  habits: Habit[];
  /** Today as a "YYYY-MM-DD" string in the user's time zone ("" until loaded). */
  today: string;
  status: LoadStatus;
  /** Bumps after every successful change, so analytics can refetch. */
  version: number;
  refresh: () => Promise<void>;
  /** Quietly re-read today's habits (after editing a past day, which changes streaks). */
  syncToday: () => Promise<void>;
  toggleHabit: (id: string) => Promise<void>;
  /** Skip today for one habit, or take the skip back. */
  toggleSkip: (id: string) => Promise<void>;
  /** Habits to break: log a slip today (with an optional note), or take it back. Rejects on failure so the dialog can stay open. */
  setSlip: (id: string, slipped: boolean, note?: string) => Promise<void>;
  /** Count habits: set how far today got. */
  setAmount: (id: string, amount: number) => Promise<void>;
  /** Timed habits: start, pause or lengthen the timer of `date` (today unless given). Starting one pauses the one that runs. */
  setTimer: (id: string, timer: HabitTimer, date?: string) => Promise<void>;
  /** Yesterday's habit whose timer was still running at midnight. Its minutes count for the day it was started. */
  overnight: { habit: Habit; date: string } | null;
  /** Put a note on today (empty text removes it). Rejects on failure so the editor can stay open. */
  setNote: (id: string, text: string) => Promise<void>;
  addHabit: (input: NewHabit) => Promise<void>;
  updateHabit: (id: string, input: Partial<NewHabit>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  /** Bring back a deleted habit, with its history. */
  restoreHabit: (id: string) => Promise<void>;
  /** Put one group's habits in a new order (`ids`, first to last) and save it. */
  reorderGroup: (group: TimeOfDay, ids: string[]) => Promise<void>;
}

// The server's order: habits the user put in order first, in that order; then timed habits by time, Anytime habits after them
// (each keeping the order they came in). Used to place a habit that was just added, edited or brought back.
const minutes = (h: Habit) => (h.time ? parseDisplayTime(h.time) : Number.MAX_SAFE_INTEGER);
const byOrder = (a: Habit, b: Habit) => {
  if (a.position !== null && b.position !== null) return a.position - b.position;
  if (a.position !== null || b.position !== null) return a.position !== null ? -1 : 1;
  return minutes(a) - minutes(b);
};

const HabitsContext = React.createContext<HabitsContextValue | null>(null);

/** This device's calendar day in the user's time zone, "YYYY-MM-DD". */
function localDay(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toDateString();
  }
}

/** Timers run past midnight at most this far into the next day. */
const OVERNIGHT_HOURS = 12;

const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** How often an open tab checks whether midnight has passed. */
const DAY_CHECK_MS = 60_000;

export function HabitsProvider({ children }: { children: React.ReactNode }) {
  const { status: settingsStatus, settings } = useSettings();
  const [habits, setHabits] = React.useState<Habit[]>([]);
  const [status, setStatus] = React.useState<LoadStatus>("loading");
  const [version, setVersion] = React.useState(0);
  const [today, setToday] = React.useState("");
  const habitsRef = React.useRef(habits);
  habitsRef.current = habits;
  const todayRef = React.useRef(today);
  todayRef.current = today;
  // the local day the list was loaded on, so an open tab notices when midnight passes
  const loadedOn = React.useRef("");
  const timeZoneRef = React.useRef(settings.timezone);
  timeZoneRef.current = settings.timezone;
  const inFlight = React.useRef(new Set<string>());
  // +/- taps can overlap: each sends the absolute amount, and only the newest answer is applied
  const amountSeq = React.useRef(new Map<string, number>());
  const bump = () => setVersion((v) => v + 1);

  const refresh = React.useCallback(async () => {
    setStatus("loading");
    try {
      const res = await api.get<{ today: string; habits: HabitDto[] }>("/habits");
      loadedOn.current = localDay(timeZoneRef.current);
      setToday(res.today);
      setHabits(res.habits.map(habitFromDto));
      setStatus("ready");
      setVersion((v) => v + 1);
    } catch {
      setStatus("error");
    }
  }, []);

  const syncToday = React.useCallback(async () => {
    try {
      const res = await api.get<{ today: string; habits: HabitDto[] }>("/habits");
      loadedOn.current = localDay(timeZoneRef.current);
      setToday(res.today);
      setHabits(res.habits.map(habitFromDto));
      setVersion((v) => v + 1);
    } catch {
      /* keep what we have */
    }
  }, []);

  // wait for settings so the server knows this device's time zone before we ask for "today"
  React.useEffect(() => {
    if (settingsStatus === "ready") void refresh();
  }, [settingsStatus, refresh]);

  // habit times are shown the account's way ("7:30 AM" or "19:30"): re-read them quietly when that setting changes
  const clockKey = `${settings.locale}|${settings.timeFormat ?? ""}`;
  const shownClock = React.useRef(clockKey);
  React.useEffect(() => {
    if (shownClock.current === clockKey) return;
    shownClock.current = clockKey;
    if (status === "ready") void syncToday();
  }, [clockKey, status, syncToday]);

  // A tab left open past midnight would otherwise keep showing yesterday. Re-read the list when the day changes,
  // checking every minute and whenever the tab comes back into view.
  React.useEffect(() => {
    if (status !== "ready") return;
    const check = () => {
      if (document.visibilityState === "visible" && loadedOn.current && localDay(timeZoneRef.current) !== loadedOn.current) void syncToday();
    };
    const timer = setInterval(check, DAY_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [status, syncToday]);

  const toggleHabit = React.useCallback(async (id: string) => {
    const before = habitsRef.current.find((h) => h.id === id);
    if (!before || inFlight.current.has(id)) return;
    inFlight.current.add(id);

    amountSeq.current.set(id, (amountSeq.current.get(id) ?? 0) + 1); // an amount or timer answer still on its way is older than this
    const next = !before.done;
    // the day on screen, not the server's "today": if midnight just passed, the tap still applies to the day the user sees
    const day = todayRef.current || "today";
    setHabits((hs) => hs.map((h) => (h.id === id ? toggledOptimistically(h, next) : h)));
    try {
      const dto = next ? await api.put<HabitDto>(`/habits/${id}/completions/${day}`) : await api.del<HabitDto>(`/habits/${id}/completions/${day}`);
      setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)));
      bump();
    } catch {
      setHabits((hs) => hs.map((h) => (h.id === id ? before : h)));
      notify(tr("Couldn’t update that habit. Try again."));
    } finally {
      inFlight.current.delete(id);
    }
  }, []);

  const toggleSkip = React.useCallback(async (id: string) => {
    const before = habitsRef.current.find((h) => h.id === id);
    if (!before || inFlight.current.has(id)) return;
    inFlight.current.add(id);
    amountSeq.current.set(id, (amountSeq.current.get(id) ?? 0) + 1);
    const skip = !before.skipped;
    const day = todayRef.current || "today";
    setHabits((hs) => hs.map((h) => (h.id === id ? skippedOptimistically(h, skip) : h)));
    try {
      const dto = skip ? await api.put<HabitDto>(`/habits/${id}/skips/${day}`) : await api.del<HabitDto>(`/habits/${id}/skips/${day}`);
      setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)));
      bump();
    } catch {
      setHabits((hs) => hs.map((h) => (h.id === id ? before : h)));
      notify(tr("Couldn’t update that habit. Try again."));
    } finally {
      inFlight.current.delete(id);
    }
  }, []);

  const setSlip = React.useCallback(async (id: string, slip: boolean, note?: string) => {
    const before = habitsRef.current.find((h) => h.id === id);
    if (!before || inFlight.current.has(id)) return;
    inFlight.current.add(id);
    const day = todayRef.current || "today";
    setHabits((hs) => hs.map((h) => (h.id === id ? slippedOptimistically(h, slip) : h)));
    try {
      let dto = slip ? await api.put<HabitDto>(`/habits/${id}/slips/${day}`) : await api.del<HabitDto>(`/habits/${id}/slips/${day}`);
      const text = note?.trim();
      if (slip && text) dto = await api.put<HabitDto>(`/habits/${id}/notes/${day}`, { text });
      setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)));
      bump();
    } catch (e) {
      setHabits((hs) => hs.map((h) => (h.id === id ? before : h)));
      notify(tr("Couldn’t update that habit. Try again."));
      throw e;
    } finally {
      inFlight.current.delete(id);
    }
  }, []);

  const setAmount = React.useCallback(async (id: string, amount: number) => {
    const before = habitsRef.current.find((h) => h.id === id);
    if (!before?.goal || inFlight.current.has(id)) return;
    const seq = (amountSeq.current.get(id) ?? 0) + 1;
    amountSeq.current.set(id, seq);
    const day = todayRef.current || "today";
    setHabits((hs) => hs.map((h) => (h.id === id ? withAmount(h, amount) : h)));
    try {
      const dto = await api.put<HabitDto>(`/habits/${id}/progress/${day}`, { amount });
      if (amountSeq.current.get(id) === seq) setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)));
      bump();
    } catch {
      if (amountSeq.current.get(id) === seq) setHabits((hs) => hs.map((h) => (h.id === id ? before : h)));
      notify(tr("Couldn’t update that habit. Try again."));
    }
  }, []);

  const [overnight, setOvernight] = React.useState<{ habit: Habit; date: string } | null>(null);
  const overnightRef = React.useRef(overnight);
  overnightRef.current = overnight;

  // just after midnight, a timer started yesterday may still be running: today's list doesn't have it
  const hasTimed = habits.some((h) => h.goal?.timed);
  React.useEffect(() => {
    setOvernight(null);
    if (!today || !hasTimed || new Date().getHours() >= OVERNIGHT_HOURS) return;
    let cancelled = false;
    const date = dayBefore(today);
    api
      .get<{ habits: HabitDto[] }>(`/habits?date=${date}`)
      .then((r) => {
        const habit = r.habits.map(habitFromDto).find((h) => h.timer?.running);
        if (!cancelled && habit) setOvernight({ habit, date });
      })
      .catch(() => {}); // it keeps running on the server either way
    return () => {
      cancelled = true;
    };
  }, [today, hasTimed]);

  const setTimerRef = React.useRef<HabitsContextValue["setTimer"] | null>(null);
  const setTimer = React.useCallback(async (id: string, timer: HabitTimer, date?: string) => {
    const day = date ?? todayRef.current;
    const find = (of: string, on: string) => (on === todayRef.current ? habitsRef.current.find((h) => h.id === of) : overnightRef.current?.date === on && overnightRef.current.habit.id === of ? overnightRef.current.habit : undefined);
    const patch = (of: string, on: string, fn: (h: Habit) => Habit) => {
      if (on === todayRef.current) setHabits((hs) => hs.map((h) => (h.id === of ? fn(h) : h)));
      else setOvernight((o) => (o && o.date === on && o.habit.id === of ? { ...o, habit: fn(o.habit) } : o));
    };
    const before = find(id, day);
    if (!before?.goal || inFlight.current.has(id)) return;
    const seq = (amountSeq.current.get(id) ?? 0) + 1;
    amountSeq.current.set(id, seq);

    // one timer at a time: the server pauses the other one too
    const all = [...habitsRef.current.map((habit) => ({ habit, date: todayRef.current })), ...(overnightRef.current ? [overnightRef.current] : [])];
    const other = timer.running ? all.find((o) => !(o.habit.id === id && o.date === day) && o.habit.timer?.running && !hasEnded(o.habit.timer)) : undefined;
    if (other) patch(other.habit.id, other.date, (h) => (h.timer ? withTimer(h, paused(h.timer)) : h));
    patch(id, day, (h) => withTimer(h, timer));
    try {
      const { running, seconds, target } = timer;
      const dto = await api.put<HabitDto>(`/habits/${id}/timer/${day || "today"}`, { running, seconds, target, agoMs: Math.max(0, Date.now() - timer.at) });
      if (amountSeq.current.get(id) === seq) patch(id, day, () => habitFromDto(dto));
      if (other) {
        notify(tr("{name} is paused at {n} min.", { name: other.habit.name, n: Math.floor(secondsOf(other.habit.timer!) / 60) }), {
          label: tr("Undo"),
          run: () => {
            const back = find(other.habit.id, other.date);
            if (back) void setTimerRef.current?.(other.habit.id, started(back), other.date);
          },
        });
      }
      bump();
    } catch {
      if (amountSeq.current.get(id) === seq) patch(id, day, () => before);
      if (other) patch(other.habit.id, other.date, () => other.habit);
      notify(tr("Couldn’t update that habit. Try again."));
    }
  }, []);
  setTimerRef.current = setTimer;

  const setNote = React.useCallback(async (id: string, text: string) => {
    const day = todayRef.current || "today";
    const trimmed = text.trim();
    const dto = trimmed ? await api.put<HabitDto>(`/habits/${id}/notes/${day}`, { text: trimmed }) : await api.del<HabitDto>(`/habits/${id}/notes/${day}`);
    setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)));
  }, []);

  const addHabit = React.useCallback(async (input: NewHabit) => {
    const dto = await api.post<HabitDto>("/habits", { ...input, name: input.name.trim() });
    setHabits((hs) => [...hs, habitFromDto(dto)].sort(byOrder));
    bump();
  }, []);

  const updateHabit = React.useCallback(async (id: string, input: Partial<NewHabit>) => {
    const dto = await api.patch<HabitDto>(`/habits/${id}`, input.name === undefined ? input : { ...input, name: input.name.trim() });
    setHabits((hs) => hs.map((h) => (h.id === id ? habitFromDto(dto) : h)).sort(byOrder));
    bump();
  }, []);

  const deleteHabit = React.useCallback(async (id: string) => {
    const before = habitsRef.current;
    setHabits((hs) => hs.filter((h) => h.id !== id));
    try {
      await api.del(`/habits/${id}`);
      bump();
    } catch {
      setHabits(before);
      notify(tr("Couldn’t delete that habit. Try again."));
    }
  }, []);

  const restoreHabit = React.useCallback(async (id: string) => {
    const dto = await api.post<HabitDto>(`/habits/${id}/restore`, {});
    setHabits((hs) => [...hs.filter((h) => h.id !== id), habitFromDto(dto)].sort(byOrder));
    bump();
  }, []);

  // Drags can come quickly one after another: each sends the whole order, and only the newest answer is applied.
  const orderSeq = React.useRef(0);
  const reorderGroup = React.useCallback(async (group: TimeOfDay, ids: string[]) => {
    const before = habitsRef.current;
    const byId = new Map(before.map((h) => [h.id, h]));
    const moved = ids.map((id) => byId.get(id)).filter((h): h is Habit => !!h);
    if (moved.length !== ids.length) return;
    // the group's habits take the new order in place; every other habit keeps its place
    let i = 0;
    // habits to break sit in the Anytime group but are listed on their own, so they keep their place
    const next = before.map((h) => (h.group === group && h.kind !== "break" ? moved[i++]! : h)).map((h, position) => ({ ...h, position }));
    const seq = ++orderSeq.current;
    setHabits(next);
    try {
      const res = await api.put<{ today: string; habits: HabitDto[] }>("/habits/order", { ids: next.map((h) => h.id) });
      if (orderSeq.current === seq) {
        setToday(res.today);
        setHabits(res.habits.map(habitFromDto));
      }
      bump();
    } catch {
      if (orderSeq.current === seq) setHabits(before);
      notify(tr("Couldn’t save the new order. Try again."));
    }
  }, []);

  const value = React.useMemo(
    () => ({ habits, today, status, version, refresh, syncToday, toggleHabit, toggleSkip, setSlip, setAmount, setTimer, overnight, setNote, addHabit, updateHabit, deleteHabit, restoreHabit, reorderGroup }),
    [habits, today, status, version, refresh, syncToday, toggleHabit, toggleSkip, setSlip, setAmount, setTimer, overnight, setNote, addHabit, updateHabit, deleteHabit, restoreHabit, reorderGroup]
  );
  return <HabitsContext.Provider value={value}>{children}</HabitsContext.Provider>;
}

export function useHabits() {
  const ctx = React.useContext(HabitsContext);
  if (!ctx) throw new Error("useHabits must be used within HabitsProvider");
  return ctx;
}
