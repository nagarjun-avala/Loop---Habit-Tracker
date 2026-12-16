import { SkipForward, Undo2 } from "lucide-react";
import { describeSchedule, isRestDay, streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AmountStepper } from "./amount-stepper";
import { HabitCheck } from "./habit-check";
import { StreakDots } from "./streak-dots";

interface HabitRowProps {
  habit: Habit;
  onToggle: (id: string) => void;
  /** Count habits: set how far the day got. */
  onAmount?: (id: string, amount: number) => void;
  /** Skip the day shown, or take the skip back. */
  onSkip?: (id: string) => void;
}

/** Second line under the name: time, plus how often it's expected (when that isn't simply every day). */
function detail(h: Habit) {
  if (h.goal) {
    const goal = `Goal ${h.goal.target}${h.goal.unit ? ` ${h.goal.unit}` : ""}`;
    if (h.schedule.type === "weekly") return `${goal} · ${h.weekDone ?? 0} of ${h.weekTarget ?? h.schedule.times} this week`;
    return h.schedule.type === "days" ? `${goal} · ${describeSchedule(h.schedule)}` : goal;
  }
  if (h.schedule.type === "weekly") return `${h.weekDone ?? 0} of ${h.weekTarget ?? h.schedule.times} this week`;
  if (h.schedule.type === "days") return describeSchedule(h.schedule);
  return null;
}

export function HabitRow({ habit, onToggle, onAmount, onSkip }: HabitRowProps) {
  // A rest day is shown in the quieter text colour. (Fading the whole row with opacity made the text fail contrast.)
  const rest = isRestDay(habit) || habit.skipped;
  return (
    <li className="flex items-center gap-3 border-b border-muted py-2.5 last:border-0 md:gap-4">
      <HabitCheck
        checked={habit.done}
        label={`Mark ${habit.name} ${habit.done ? "incomplete" : "done"}`}
        onToggle={() => onToggle(habit.id)}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("text-base font-medium", (habit.done || rest) && "text-muted-foreground", habit.done && "line-through")}>{habit.name}</p>
        <p className="text-sm text-muted-foreground">
          {habit.skipped ? "Skipped" : [habit.time, detail(habit)].filter(Boolean).join(" · ") || "Any time"}
          {/* phones: the streak goes here, on the second line, instead of taking width from the name */}
          <span className={cn("whitespace-nowrap font-semibold sm:hidden", rest ? "text-muted-foreground" : "text-success")}> · {streakLabel(habit)}</span>
        </p>
      </div>
      {habit.goal && onAmount && !habit.skipped && <AmountStepper name={habit.name} goal={habit.goal} amount={habit.amount} onChange={(a) => onAmount(habit.id, a)} />}
      <StreakDots history={habit.history} className={cn("hidden sm:flex", habit.goal && "lg:flex sm:hidden")} />
      <p className={cn("hidden w-[100px] shrink-0 text-right text-sm font-semibold sm:block", rest ? "text-muted-foreground" : "text-success")}>{streakLabel(habit)}</p>
      {onSkip && (habit.skipped || !habit.done) && (
        <button
          type="button"
          onClick={() => onSkip(habit.id)}
          aria-label={habit.skipped ? `Undo skip for ${habit.name}` : `Skip ${habit.name} for this day`}
          title={habit.skipped ? "Undo skip" : "Skip this day (keeps your streak)"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {habit.skipped ? <Undo2 className="h-4 w-4" aria-hidden /> : <SkipForward className="h-4 w-4" aria-hidden />}
        </button>
      )}
      {onSkip && !habit.skipped && habit.done && <span aria-hidden className="h-9 w-9 shrink-0" />}
    </li>
  );
}
