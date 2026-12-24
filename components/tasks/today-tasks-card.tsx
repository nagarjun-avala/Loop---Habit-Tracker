"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionError, SectionNote } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { formatShortDate } from "@/lib/calendar";
import { taskWhen } from "@/lib/task-groups";
import { tickedToday, useTasks } from "@/lib/tasks-context";
import type { Task, TaskTick } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { QuickAddTask } from "./quick-add";
import { TaskRow } from "./task-row";
import { tr } from "@/lib/i18n";

const Heading = ({ children, warn }: { children: React.ReactNode; warn?: boolean }) => (
  <h3 className={`mb-0.5 mt-4 font-sans text-[13px] font-medium uppercase tracking-[0.08em] ${warn ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`}>{children}</h3>
);

/** Tasks on the Today page: late ones and today's, with what was ticked today, and a line to add one. Past days are read only. */
export function TodayTasksCard({ date }: { date: string }) {
  const { open, doneToday, today, status } = useTasks();
  if (status === "error") return <SectionError title={tr("Tasks")} />;
  if (!today) return <TodayTasksSkeleton />;
  if (date !== today) return <PastDayTasks date={date} />;
  if (status === "loading") return <TodayTasksSkeleton />;

  const overdue = open.filter((t) => t.date && t.date < today && !tickedToday(t, today));
  const dueToday = open.filter((t) => t.date === today && !tickedToday(t, today));
  const done = doneToday;
  const total = overdue.length + dueToday.length + done.length;
  const left = overdue.length + dueToday.length;

  return (
    <Card role="region" className="px-5 pb-5 pt-3 md:px-7" aria-labelledby="today-tasks-title">
      <div className="flex items-center justify-between gap-3 pt-3.5">
        <h2 id="today-tasks-title" className="text-[22px] font-semibold">{tr("Today’s tasks")}</h2>
        <Link href="/tasks" className="whitespace-nowrap text-sm text-muted-foreground hover:text-foreground">
          {total > 0 && `${tr("{left} of {total} left", { left, total })} · `}{tr("All tasks →")}
        </Link>
      </div>
      {overdue.length > 0 && (
        <>
          <Heading warn>{tr("Overdue")}</Heading>
          <ul aria-label={tr("Overdue tasks")}>{overdue.map((t) => <TaskRow key={t.id} task={t} manage={false} />)}</ul>
        </>
      )}
      {dueToday.length + done.length > 0 && (
        <>
          {overdue.length > 0 && <Heading>{tr("Today")}</Heading>}
          <ul aria-label={tr("Today’s tasks")}>{[...dueToday, ...done].map((t) => <TaskRow key={t.id} task={t} hideToday manage={false} />)}</ul>
        </>
      )}
      {total === 0 && <p className="pt-2 text-sm text-muted-foreground">{tr("Nothing due today.")}</p>}
      <QuickAddTask date={today} />
    </Card>
  );
}

function PastDayTasks({ date }: { date: string }) {
  const { version } = useTasks();
  const day = useApi<{ date: string; done: TaskTick[]; due: Task[] }>(`/tasks/day?date=${date}`, `${date}:${version}`);
  if (!day.data || day.data.date !== date) return day.error ? <SectionError title={tr("Tasks")} /> : <TodayTasksSkeleton />;
  const { done, due } = day.data;
  if (done.length + due.length === 0) return <SectionNote title={tr("Tasks on {date}", { date: formatShortDate(date) })}>{tr("Nothing was due or done that day.")}</SectionNote>;
  return (
    <Card role="region" className="px-5 pb-5 pt-3 md:px-7" aria-labelledby="past-tasks-title">
      <h2 id="past-tasks-title" className="pt-3.5 text-[22px] font-semibold">{tr("Tasks on {date}", { date: formatShortDate(date) })}</h2>
      <ul className="mt-2">
        {done.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
            <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-primary"><Check className="h-4 w-4 text-primary-foreground" strokeWidth={3.5} aria-hidden /></span>
            <div className="min-w-0">
              <p className="text-muted-foreground line-through">{t.title}</p>
              {t.due && t.due !== date && <p className="text-sm text-muted-foreground">{tr("Was due {date}", { date: formatShortDate(t.due) })}</p>}
            </div>
            <span className="sr-only">{tr("Done")}</span>
          </li>
        ))}
        {due.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
            <span className="h-[30px] w-[30px] shrink-0 rounded-full border-2 border-check" aria-hidden />
            <div className="min-w-0">
              <p>{t.title}</p>
              <p className="text-sm text-muted-foreground">{[tr("Still open"), taskWhen(t, date, { hideToday: true })].filter(Boolean).join(" · ")}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The next few dated tasks after today, under today's on the Tasks tab. */
export function ComingUpCard() {
  const { open, today, status } = useTasks();
  if (status !== "ready" || !today) return null;
  const next = open.filter((t) => t.date && t.date > today).slice(0, 4);
  if (next.length === 0) return null;
  return (
    <Card role="region" aria-labelledby="coming-up-title">
      <h2 id="coming-up-title" className="font-sans text-sm font-normal text-muted-foreground">{tr("Coming up")}</h2>
      <ul className="mt-1">
        {next.map((t) => (
          <li key={t.id} className="border-b py-2.5 last:border-b-0">
            <p className="text-[15px]">{t.title}</p>
            <p className="text-sm text-muted-foreground">{[taskWhen(t, today), t.repeatLabel].filter(Boolean).join(" · ")}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function TodayTasksSkeleton() {
  return (
    <Card className="flex flex-col gap-3 px-5 py-6 md:px-7" aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading tasks…")}</span>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </Card>
  );
}
