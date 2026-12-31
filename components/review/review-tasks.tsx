"use client";

import * as React from "react";
import { HabitCheck } from "@/components/habits/habit-check";
import { formatShortDate } from "@/lib/calendar";
import { tasksLine, type ReviewTasks } from "@/lib/review";
import { tickedToday, useTasks } from "@/lib/tasks-context";
import { cn } from "@/lib/utils";
import { AreaCard } from "./parts";
import { tr } from "@/lib/i18n";

/** The week's tasks, with the ones still open to tick off here. A ticked one stays in the list so it can be unticked. */
export function ReviewTasksCard({ tasks, className }: { tasks: ReviewTasks; className?: string }) {
  const { open, doneToday, today, status, toggleTask } = useTasks();
  const [listed] = React.useState(tasks.open);
  const all = [...open, ...doneToday];
  const more = tasks.openCount - tasks.open.length;

  return (
    <AreaCard area="tasks" title={tr("To-dos")} line={tasksLine(tasks)} className={className}>
      {listed.length > 0 && (
        <>
          <h3 className="mt-4 border-b pb-1.5 font-sans text-sm font-semibold">{tr("Still open")}</h3>
          <ul aria-label={tr("Still open")}>
            {listed.map((t) => {
              const task = all.find((x) => x.id === t.id);
              const done = status === "ready" && (!task || task.done || tickedToday(task, today));
              return (
                <li key={t.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                  <HabitCheck checked={done} label={t.title} onToggle={() => task && void toggleTask(task)} />
                  <div className="min-w-0">
                    <p className={cn("break-words text-[15px]", done && "text-muted-foreground line-through")}>{t.title}</p>
                    <p className={cn("text-sm", done ? "text-muted-foreground" : "text-red-700 dark:text-red-400")}>{tr("Was due {date}", { date: formatShortDate(t.date) })}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {more > 0 && <p className="mt-1 text-sm text-muted-foreground">{tr("and {more} more on the To-dos page", { more })}</p>}
        </>
      )}
    </AreaCard>
  );
}
