import { describeSchedule, isRestDay, streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HabitCheck } from "./habit-check";
import { StreakDots } from "./streak-dots";

interface HabitRowProps {
  habit: Habit;
  onToggle: (id: string) => void;
}

/** Second line under the name: time, plus how often it's expected (when that isn't simply every day). */
function detail(h: Habit) {
  if (h.schedule.type === "weekly") return `${h.weekDone ?? 0} of ${h.weekTarget ?? h.schedule.times} this week`;
  if (h.schedule.type === "days") return describeSchedule(h.schedule);
  return null;
}

export function HabitRow({ habit, onToggle }: HabitRowProps) {
  // A rest day is shown in the quieter text colour. (Fading the whole row with opacity made the text fail contrast.)
  const rest = isRestDay(habit);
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
          {[habit.time, detail(habit)].filter(Boolean).join(" · ") || "Any time"}
          {/* phones: the streak goes here, on the second line, instead of taking width from the name */}
          <span className={cn("whitespace-nowrap font-semibold sm:hidden", rest ? "text-muted-foreground" : "text-success")}> · {streakLabel(habit)}</span>
        </p>
      </div>
      <StreakDots history={habit.history} className="hidden sm:flex" />
      <p className={cn("hidden w-[100px] shrink-0 text-right text-sm font-semibold sm:block", rest ? "text-muted-foreground" : "text-success")}>{streakLabel(habit)}</p>
    </li>
  );
}
