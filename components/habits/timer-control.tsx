"use client";

import * as React from "react";
import { Maximize2, Pause, Play } from "lucide-react";
import { useTimerUi } from "@/components/timer/timer-provider";
import { Progress } from "@/components/ui/progress";
import { prepareChime } from "@/lib/chime";
import { clockText, extended, hasEnded, paused, started } from "@/lib/habit-timer";
import { useHabits } from "@/lib/habits-context";
import { goalText } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { tr } from "@/lib/i18n";
import { useTimerSeconds } from "@/lib/use-timer-seconds";
import { cn } from "@/lib/utils";
import { AmountInput } from "./amount-stepper";

const PILL =
  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Start or Pause, how far today got, and the minutes: typed in the box when they were done without the timer. */
export function TimerControl({ habit, onAmount, className }: { habit: Habit; onAmount: (minutes: number) => void; className?: string }) {
  const { today, setTimer } = useHabits();
  const { openLarge, showRow } = useTimerUi();
  const seconds = useTimerSeconds(habit.timer);
  const goal = habit.goal!;
  const timer = habit.timer;
  const running = !!timer?.running && !hasEnded(timer);
  const minutes = timer ? Math.max(habit.amount, Math.floor(seconds / 60)) : habit.amount;
  const full = running ? timer.target : goal.target * 60;
  const counted = running ? seconds : Math.max(seconds, minutes * 60);

  // while it runs here, the corner card is only needed once this row is scrolled away
  const row = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!running || !row.current) return;
    const seen = new IntersectionObserver(([e]) => showRow(!!e?.isIntersecting));
    seen.observe(row.current);
    return () => {
      seen.disconnect();
      showRow(false);
    };
  }, [running, showRow]);

  const start = () => {
    prepareChime();
    void setTimer(habit.id, habit.done && (!timer || hasEnded(timer)) ? extended(habit) : started(habit));
  };

  return (
    <div ref={row} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      {running ? (
        <button type="button" aria-label={tr("Pause {name}", { name: habit.name })} onClick={() => void setTimer(habit.id, paused(timer))} className={cn(PILL, "border-transparent bg-primary text-primary-foreground hover:brightness-110")}>
          <Pause className="h-4 w-4 fill-current" aria-hidden />
          {tr("Pause")}
        </button>
      ) : (
        <button type="button" aria-label={habit.done ? tr("5 more minutes of {name}", { name: habit.name }) : tr("Start {name}", { name: habit.name })} onClick={start} className={cn(PILL, "bg-card hover:bg-muted")}>
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
          {habit.done ? tr("5 more minutes") : tr("Start")}
        </button>
      )}
      {/* phones: the bar goes on its own line below */}
      <Progress value={(counted / full) * 100} label={tr("Time done for {name}", { name: habit.name })} className="h-2 min-w-0 flex-1 max-sm:order-1 max-sm:basis-full" />
      {running ? (
        <div className="flex items-center gap-1">
          <p role="timer" className="whitespace-nowrap text-[15px] font-semibold tabular-nums text-success">{tr("{time} left", { time: clockText(timer.target - seconds) })}</p>
          <button type="button" aria-label={tr("Large timer")} title={tr("Large timer")} onClick={() => openLarge(habit.id, today)} className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Maximize2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
          <AmountInput name={habit.name} goal={goal} amount={minutes} onChange={onAmount} />
          <span aria-hidden className="whitespace-nowrap">/ {goalText(goal)}</span>
        </div>
      )}
    </div>
  );
}
