import { CalendarDays, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeSchedule, streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DeleteHabitDialog } from "./delete-habit-dialog";
import { HabitCalendarDialog } from "./habit-calendar-dialog";
import { HABIT_COLUMNS } from "./habit-columns";
import { HabitFormDialog } from "./habit-form-dialog";
import { StreakDots } from "./streak-dots";

const ICON_BUTTON = "h-10 w-10 max-[359px]:h-9 max-[359px]:w-9 md:h-11 md:w-11";

export function HabitManageRow({ habit }: { habit: Habit }) {
  const schedule = describeSchedule(habit.schedule);
  return (
    <li className={cn("flex items-center gap-1 border-b border-muted py-2 last:border-0", HABIT_COLUMNS)}>
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium sm:truncate">{habit.name}</p>
        <p className="text-sm text-muted-foreground sm:truncate">
          {habit.time ?? "Any time"}
          {habit.goal && ` · Goal ${habit.goal.target}${habit.goal.unit ? ` ${habit.goal.unit}` : ""}`}
          {/* below laptop width there is no separate "how often" column, so it goes under the name */}
          {habit.schedule.type !== "daily" && <span className="lg:hidden"> · {schedule}</span>}
        </p>
      </div>
      <p className="hidden truncate text-sm text-muted-foreground lg:block" title={schedule}>{schedule}</p>
      <StreakDots history={habit.history} className="hidden xl:flex" />
      <p className="hidden text-right text-sm font-semibold text-success sm:block">{streakLabel(habit)}</p>
      <div className="flex shrink-0 justify-end">
        <HabitCalendarDialog
          habit={habit}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={`History for ${habit.name}`}>
              <CalendarDays className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
        <HabitFormDialog
          habit={habit}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={`Edit ${habit.name}`}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
        <DeleteHabitDialog
          habit={habit}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={`Delete ${habit.name}`}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
      </div>
    </li>
  );
}
