"use client";

import * as React from "react";
import { Maximize2, Pause, X } from "lucide-react";
import { HabitBadge } from "@/components/habits/habit-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { clockText, extended, paused } from "@/lib/habit-timer";
import { useHabits } from "@/lib/habits-context";
import { tr, trn } from "@/lib/i18n";
import { useTimerSeconds } from "@/lib/use-timer-seconds";
import type { TimedDay } from "./timer-provider";

const ROUND = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** In the corner while a timer runs out of sight, and on every page when the time is up. */
export function TimerCard({ day: { habit, date }, finished, onOpen, onDismiss }: { day: TimedDay; finished: boolean; onOpen: () => void; onDismiss: () => void }) {
  const { setTimer } = useHabits();
  const seconds = useTimerSeconds(habit.timer);
  const timer = habit.timer;
  // room to scroll the end of the page out from under the card
  React.useEffect(() => {
    document.body.style.paddingBottom = "6rem";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, []);
  if (!timer) return null;
  return (
    <section
      aria-label={tr("Timer")}
      className="fixed inset-x-4 bottom-20 z-30 rounded-2xl border border-accent-border bg-card p-3 shadow-lg md:inset-x-auto md:bottom-6 md:right-6 md:w-[320px]"
    >
      <div className="flex items-center gap-3">
        <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} />
        {finished ? (
          <div role="status" className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-semibold">{tr("Time’s up: {name}", { name: habit.name })}</p>
            <p className="text-sm text-muted-foreground">{trn(habit.amount, "{n} minute done today", "{n} minutes done today")}</p>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{habit.name}</p>
            <p role="timer" className="text-sm font-semibold tabular-nums text-success">{tr("{time} left", { time: clockText(timer.target - seconds) })}</p>
          </div>
        )}
        {finished ? (
          <button type="button" aria-label={tr("Dismiss")} onClick={onDismiss} className={`${ROUND} text-muted-foreground hover:bg-muted`}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <>
            <button type="button" aria-label={tr("Large timer")} title={tr("Large timer")} onClick={onOpen} className={`${ROUND} text-muted-foreground hover:bg-muted`}>
              <Maximize2 className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" aria-label={tr("Pause {name}", { name: habit.name })} onClick={() => void setTimer(habit.id, paused(timer), date)} className={`${ROUND} bg-primary text-primary-foreground hover:opacity-90`}>
              <Pause className="h-4 w-4 fill-current" aria-hidden />
            </button>
          </>
        )}
      </div>
      {finished ? (
        <Button variant="outline" className="mt-3 w-full" onClick={() => void setTimer(habit.id, extended(habit), date)}>{tr("5 more minutes")}</Button>
      ) : (
        <Progress value={(seconds / timer.target) * 100} label={tr("Time done")} className="mt-3 h-1.5" />
      )}
    </section>
  );
}
