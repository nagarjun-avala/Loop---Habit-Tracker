"use client";

import { Pencil, Repeat2, Trash2 } from "lucide-react";
import { HabitCheck } from "@/components/habits/habit-check";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { daysLate, taskWhen } from "@/lib/task-groups";
import { tickedToday, useTasks } from "@/lib/tasks-context";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TaskFormDialog } from "./task-form-dialog";
import { tr, trn } from "@/lib/i18n";

const ICON_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface TaskRowProps {
  task: Task;
  /** Under the Today heading the day is left out of the second line. */
  hideToday?: boolean;
  /** Show the edit and delete buttons. */
  manage?: boolean;
}

/** One task: a tick box, its title, when it's due, how it repeats, and how late it is. */
export function TaskRow({ task, hideToday, manage = true }: TaskRowProps) {
  const { today, toggleTask, deleteTask } = useTasks();
  const done = tickedToday(task, today) || task.done;
  const late = done ? 0 : daysLate(task, today);
  // a repeating task ticked today has already moved on: say where to
  const when = done && task.repeat && task.date && task.date > today ? tr("Next: {when}", { when: taskWhen(task, today) ?? "" }) : taskWhen(task, today, { hideToday });

  return (
    <li className="flex items-center gap-2 border-b py-2 last:border-b-0 sm:gap-3" data-testid="task-row">
      <HabitCheck checked={done} label={task.title} onToggle={() => void toggleTask(task)} />
      <div className="min-w-0 flex-1">
        <p className={cn("break-words text-[15px] sm:text-base", done && "text-muted-foreground line-through")}>{task.title}</p>
        {(when || task.repeatLabel || late > 0) && (
          <p className="text-sm text-muted-foreground">
            {when}
            {late > 0 && <span className="font-semibold text-red-700 sm:hidden dark:text-red-300"> · {trn(late, "{n} day late", "{n} days late")}</span>}
            {task.repeatLabel && (
              <span className="sm:hidden">
                {when ? " · " : ""}
                <Repeat2 className="mr-0.5 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
                {task.repeatLabel}
              </span>
            )}
          </p>
        )}
      </div>
      {task.repeatLabel && (
        <span className="hidden max-w-[220px] items-center gap-1 truncate whitespace-nowrap text-[13px] text-muted-foreground sm:flex">
          <Repeat2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="truncate">{task.repeatLabel}</span>
        </span>
      )}
      {late > 0 && (
        <span className="hidden shrink-0 whitespace-nowrap rounded-full bg-red-50 px-2 sm:inline py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
          {trn(late, "{n} day late", "{n} days late")}
        </span>
      )}
      {manage && !task.done && (
        <TaskFormDialog task={task} trigger={<button type="button" aria-label={tr("Edit {title}", { title: task.title })} className={ICON_BUTTON}><Pencil className="h-4 w-4" aria-hidden /></button>} />
      )}
      {manage && (
        <ConfirmDialog
          title={tr("Delete this to-do?")}
          description={task.repeat ? tr("“{name}” and its repeats will be removed.", { name: task.title }) : tr("“{name}” will be removed.", { name: task.title })}
          confirmLabel={tr("Delete to-do")}
          destructive
          onConfirm={() => void deleteTask(task.id)}
          trigger={<button type="button" aria-label={tr("Delete {title}", { title: task.title })} className={cn(ICON_BUTTON, !task.done && "max-sm:hidden")}><Trash2 className="h-4 w-4" aria-hidden /></button>}
        />
      )}
    </li>
  );
}
