"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { chime } from "@/lib/chime";
import { hasEnded, secondsOf } from "@/lib/habit-timer";
import { useHabits } from "@/lib/habits-context";
import type { Habit } from "@/lib/types";
import { TimerCard } from "./timer-card";
import { TimerDialog } from "./timer-dialog";

export interface TimedDay {
  habit: Habit;
  date: string;
}

interface TimerUi {
  /** The large timer of a habit on `date`. */
  openLarge: (id: string, date: string) => void;
  /** The running habit's row says whether it can be seen; when it can't, the corner card shows. */
  showRow: (visible: boolean) => void;
}

const TimerUiContext = React.createContext<TimerUi | null>(null);

/** Two open tabs both see the timer end: the first one makes the sound. */
function firstToSound(key: string) {
  try {
    if (localStorage.getItem("loop-chimed") === key) return false;
    localStorage.setItem("loop-chimed", key);
  } catch {
    /* private window: sound in each */
  }
  return true;
}

/** Watches the running timer on every page: the corner card, the large timer, and the sound and message when the time is up. */
export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { habits, today, overnight, syncToday } = useHabits();
  const [rowVisible, setRowVisible] = React.useState(false);
  const [finished, setFinished] = React.useState<{ id: string; date: string } | null>(null);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const pathname = usePathname();

  const all: TimedDay[] = [...(overnight ? [overnight] : []), ...habits.map((habit) => ({ habit, date: today }))];
  const running = all.find(({ habit }) => habit.timer?.running && !hasEnded(habit.timer));
  const done = finished && all.find((d) => d.habit.id === finished.id && d.date === finished.date);
  // the large timer stays on its habit, also when that is paused or done
  const [shown, setShown] = React.useState<{ id: string; date: string } | null>(null);
  const kept = shown && all.find((d) => d.habit.id === shown.id && d.date === shown.date);

  // the timer being watched; when it stops because it reached its end (not a pause), the time is up
  const watched = React.useRef<{ id: string; date: string; target: number } | null>(null);
  const latest = React.useRef(all);
  latest.current = all;
  const sync = React.useRef(syncToday);
  sync.current = syncToday;
  const check = React.useCallback(() => {
    const was = watched.current;
    const day = was && latest.current.find((d) => d.habit.id === was.id && d.date === was.date);
    if (was && day?.habit.timer && hasEnded(day.habit.timer)) {
      watched.current = null;
      if (firstToSound(`${was.id}|${was.date}|${was.target}`)) chime();
      setFinished({ id: was.id, date: was.date });
      void sync.current(); // the server has ticked it by now
    }
    const now = latest.current.find(({ habit }) => habit.timer?.running && !hasEnded(habit.timer));
    watched.current = now ? { id: now.habit.id, date: now.date, target: now.habit.timer!.target } : null;
    if (now) setFinished(null);
    redraw();
  }, []);

  const timer = running?.habit.timer;
  const goalSeconds = (running?.habit.goal?.target ?? 0) * 60;
  React.useEffect(() => {
    check();
    if (!timer) return;
    const left = (seconds: number) => (seconds - secondsOf(timer)) * 1000;
    const end = setTimeout(check, left(timer.target) + 50);
    // the goal can come before the end, after "5 more minutes": show the tick then
    const goal = goalSeconds < timer.target && left(goalSeconds) > 0 ? setTimeout(() => void sync.current(), left(goalSeconds) + 1000) : undefined;
    return () => {
      clearTimeout(end);
      clearTimeout(goal);
    };
  }, [timer, goalSeconds, check]);

  // back in view: the timer may have been started, paused or ended on the phone
  const timed = habits.some((h) => h.goal?.timed);
  React.useEffect(() => {
    if (!timed) return;
    const back = () => {
      if (document.visibilityState === "visible") void sync.current();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [timed]);

  const ui = React.useMemo<TimerUi>(
    () => ({
      openLarge: (id, date) => setShown({ id, date }),
      showRow: setRowVisible,
    }),
    []
  );
  const close = () => {
    setShown(null);
    setFinished(null);
  };

  const card = kept ? null : (done ?? (running && !(pathname === "/" && rowVisible) ? running : null));
  return (
    <TimerUiContext.Provider value={ui}>
      {children}
      {card && <TimerCard day={card} finished={!!done} onOpen={() => ui.openLarge(card.habit.id, card.date)} onDismiss={() => setFinished(null)} />}
      {kept && <TimerDialog day={kept} finished={!!done && done.habit === kept.habit} onClose={close} />}
    </TimerUiContext.Provider>
  );
}

export function useTimerUi() {
  const ctx = React.useContext(TimerUiContext);
  if (!ctx) throw new Error("useTimerUi must be used within TimerProvider");
  return ctx;
}
