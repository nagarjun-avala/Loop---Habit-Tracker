"use client";

import { Check, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatInstantTime } from "@/lib/format";
import { clockText, extended, paused, started } from "@/lib/habit-timer";
import { useHabits } from "@/lib/habits-context";
import { countOf, tr, trn } from "@/lib/i18n";
import { useTimerSeconds } from "@/lib/use-timer-seconds";
import type { TimedDay } from "./timer-provider";

const R = 118;
const ROUND = 2 * Math.PI * R;

function Ring({ part, muted = false, children }: { part: number; muted?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto my-6 aspect-square w-[252px] max-w-full">
      <svg viewBox="0 0 252 252" className="h-full w-full" aria-hidden>
        <circle cx="126" cy="126" r={R} fill="none" strokeWidth="14" className="stroke-track" />
        {part > 0 && (
          <circle cx="126" cy="126" r={R} fill="none" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${ROUND * Math.min(1, part)} ${ROUND}`} transform="rotate(-90 126 126)" className={muted ? "stroke-check" : "stroke-success"} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** The large timer, and what it turns into when the time is up. */
export function TimerDialog({ day: { habit, date }, finished, onClose }: { day: TimedDay; finished: boolean; onClose: () => void }) {
  const { today, setTimer, toggleHabit } = useHabits();
  const seconds = useTimerSeconds(habit.timer);
  const timer = habit.timer;
  const running = !!timer?.running && !finished;
  const target = timer?.target ?? (habit.goal?.target ?? 0) * 60;
  const more = () => void setTimer(habit.id, extended(habit), date);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="text-center">
        <DialogTitle className="px-8">{habit.name}</DialogTitle>
        {finished || !timer ? (
          <>
            <Ring part={1}>
              <span className="flex h-36 w-36 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-16 w-16" strokeWidth={2.6} aria-hidden /></span>
            </Ring>
            <p role="status" className="font-display text-2xl font-semibold">{trn(habit.amount, "{n} minute done today", "{n} minutes done today")}</p>
            <DialogDescription className="mt-1">{habit.done && habit.streak > 0 ? `${tr("Ticked for today.")} ${tr("Streak: {streak}", { streak: countOf(habit.streak, habit.streakUnit) })}` : tr("Ticked for today.")}</DialogDescription>
            <div className="mt-6 flex justify-center gap-2.5">
              <Button variant="outline" onClick={more}>{tr("5 more minutes")}</Button>
              <Button onClick={onClose}>{tr("Done")}</Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">{running ? tr("Ends at {time}", { time: formatInstantTime(new Date(timer.at + (target - timer.seconds) * 1000).toISOString()) }) : tr("Paused")}</p>
            <Ring part={seconds / target} muted={!running}>
              <p role="timer" className="font-display text-[62px] font-semibold leading-none tracking-tight tabular-nums">{clockText(target - seconds)}</p>
              <p className="mt-2 text-[15px] text-muted-foreground">{tr("left of {n} min", { n: Math.round(target / 60) })}</p>
            </Ring>
            <div className="flex flex-wrap justify-center gap-2 [&>button]:px-4">
              <Button variant="outline" onClick={more}>{tr("5 more minutes")}</Button>
              <Button onClick={() => void setTimer(habit.id, running ? paused(timer) : started(habit), date)}>
                {running ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
                {running ? tr("Pause") : tr("Resume")}
              </Button>
              {date === today && !habit.done && (
                <Button variant="outline" onClick={() => { void toggleHabit(habit.id); onClose(); }}>{tr("Mark done")}</Button>
              )}
            </div>
            <DialogDescription className="mt-5">{running ? tr("You can close this page. The timer keeps going, and Loop ticks the habit when the time is up.") : tr("Your minutes are saved for today.")}</DialogDescription>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
