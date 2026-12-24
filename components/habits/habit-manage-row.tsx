import * as React from "react";
import Link from "next/link";
import { Bell, CalendarDays, GripVertical, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { goalText, describeSchedule, streakLabel } from "@/lib/schedule";
import { formatTimeInput } from "@/lib/time";
import { formatShortDate } from "@/lib/calendar";
import type { Habit } from "@/lib/types";
import { useShared } from "@/lib/shared-context";
import { cn } from "@/lib/utils";
import { ShareDialog } from "@/components/shared/share-dialog";
import { DeleteHabitDialog } from "./delete-habit-dialog";
import { HabitBadge } from "./habit-badge";
import { HabitCalendarDialog } from "./habit-calendar-dialog";
import { HABIT_COLUMNS } from "./habit-columns";
import { HabitFormDialog } from "./habit-form-dialog";
import { StreakDots } from "./streak-dots";
import { tr } from "@/lib/i18n";

const ICON_BUTTON = "h-10 w-10 max-[359px]:h-9 max-[359px]:w-9 md:h-11 md:w-11 lg:max-xl:h-9 lg:max-xl:w-9";

/** What a sortable list hands a row for its drag handle. */
export type DragHandleProps = React.HTMLAttributes<HTMLElement> & { ref: (el: HTMLElement | null) => void };

interface HabitManageRowProps {
  habit: Habit;
  /** Given when the row can be dragged into a new place. */
  dragHandle?: DragHandleProps;
  dragging?: boolean;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLLIElement>;
}

export function HabitManageRow({ habit, dragHandle, dragging, style, ref }: HabitManageRowProps) {
  const schedule = describeSchedule(habit.schedule);
  const reminderList = habit.reminders.map(formatTimeInput).join(", ");
  const { shares, status: sharedStatus } = useShared();
  const share = shares.find((s) => s.habitId === habit.id);
  const { ref: handleRef, ...handleProps } = dragHandle ?? {};
  return (
    <li
      ref={ref}
      style={style}
      data-dragging={dragging || undefined}
      className={cn(
        "flex items-center gap-1 border-b border-muted bg-card py-2 last:border-0",
        dragging && "relative z-10 rounded-lg shadow-lg ring-1 ring-border",
        HABIT_COLUMNS
      )}
    >
      {/* the handle sits in the name column, so the column headings above still line up */}
      <div className="flex min-w-0 flex-1 items-center gap-0.5">
        {dragHandle && (
          <button
            type="button"
            ref={handleRef}
            {...handleProps}
            aria-label={tr("Reorder {name}", { name: habit.name })}
            className="-ml-3 flex h-10 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" aria-hidden />
          </button>
        )}
        {/* only where the name column has room (tablets, wide screens); Today and Analytics show it at every width */}
        <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} breaking={habit.kind === "break"} size="sm" className="mr-2 hidden sm:flex lg:max-xl:hidden" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-medium sm:truncate">{habit.name}</p>
          <p className="text-sm text-muted-foreground sm:truncate">
            {habit.kind === "break" ? tr("Clean since {date}", { date: formatShortDate(habit.cleanSince ?? "") }) : habit.time ?? tr("Any time")}
            {habit.goal && ` · ${tr("Goal {goal}", { goal: goalText(habit.goal) })}`}
            {/* below laptop width there is no separate "how often" column, so it goes under the name */}
            {habit.schedule.type !== "daily" && <span className="lg:hidden"> · {schedule}</span>}
            {habit.reminders.length > 0 && (
              <span title={tr("Reminders at {times}", { times: reminderList })}>
                {" · "}
                <Bell className="inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
                <span className="sr-only">{tr("Reminders at {times}", { times: reminderList })}</span>
                <span aria-hidden> {reminderList}</span>
              </span>
            )}
            {/* phones have no room for a fourth button: a shared habit says so here, and sharing starts from its history or Settings */}
            {share && <span className="sm:hidden"> · {tr("With {name}", { name: share.friend.name })}</span>}
          </p>
        </div>
      </div>
      <p className="hidden truncate text-sm text-muted-foreground lg:block" title={schedule}>{habit.kind === "break" ? tr("To break") : schedule}</p>
      <StreakDots history={habit.history} slips={habit.kind === "break"} className="hidden xl:flex" />
      <p className="hidden text-right text-sm font-semibold text-success sm:block">{streakLabel(habit)}</p>
      <div className="flex shrink-0 justify-end">
        {share ? (
          <Button asChild variant="ghost" size="icon" className={cn(ICON_BUTTON, "text-success max-sm:hidden")}>
            <Link href={`/habits/${habit.id}#shared`} aria-label={tr("{habit} is shared with {friend}", { habit: habit.name, friend: share.friend.name })} title={tr("Shared with {name}", { name: share.friend.name })}>
              <Users className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        ) : habit.kind !== "break" && sharedStatus === "ready" && (
          <ShareDialog
            habits={[habit]}
            trigger={
              <Button variant="ghost" size="icon" className={cn(ICON_BUTTON, "max-sm:hidden")} aria-label={tr("Share {name} with a friend", { name: habit.name })} title={tr("Share with a friend")}>
                <UserPlus className="h-4 w-4" aria-hidden />
              </Button>
            }
          />
        )}
        <HabitCalendarDialog
          habit={habit}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={tr("History for {name}", { name: habit.name })}>
              <CalendarDays className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
        <HabitFormDialog
          habit={habit}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={tr("Edit {name}", { name: habit.name })}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
        <DeleteHabitDialog
          habit={habit}
          friend={share?.friend.name}
          trigger={
            <Button variant="ghost" size="icon" className={ICON_BUTTON} aria-label={tr("Delete {name}", { name: habit.name })}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
      </div>
    </li>
  );
}
