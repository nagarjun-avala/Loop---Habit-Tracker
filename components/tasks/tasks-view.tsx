"use client";

import * as React from "react";
import { ListTodo, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ThemeToggle } from "@/components/theme-toggle";
import { TasksListSkeleton } from "@/components/skeletons/page-skeletons";
import { formatShortDate } from "@/lib/calendar";
import { daysLate, dayLabel, SECTIONS, sectionOf } from "@/lib/task-groups";
import { useTasks } from "@/lib/tasks-context";
import type { TaskTick } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskRow } from "./task-row";
import { msgs, tr } from "@/lib/i18n";

const TABS = msgs("Open##tasks", "Repeating", "Done");
type Tab = (typeof TABS)[number];

const Heading = ({ children, warn, first }: { children: React.ReactNode; warn?: boolean; first?: boolean }) => (
  <h2 className={`mb-0.5 font-sans text-[13px] font-medium uppercase tracking-[0.08em] ${first ? "" : "mt-5"} ${warn ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`}>{children}</h2>
);

export function TasksView() {
  const { open, today, status } = useTasks();
  const [tab, setTab] = React.useState<Tab>("Open##tasks");
  const late = open.filter((t) => daysLate(t, today) > 0).length;
  const addButton = <Button><Plus className="h-4 w-4" aria-hidden /> {tr("Add to-do")}</Button>;

  return (
    <>
      <PageHeader
        eyebrow={status === "ready" ? `${tr("{n} open", { n: open.length })}${late ? ` · ${tr("{n} late", { n: late })}` : ""}` : tr("To-dos")}
        title={tr("To-dos")}
        actions={
          <>
            <ThemeToggle />
            <TaskFormDialog trigger={addButton} />
          </>
        }
      />
      {status === "loading" ? (
        <TasksListSkeleton />
      ) : status === "error" ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load your to-dos. Try again in a moment.")}</p>
      ) : (
        <>
          <SegmentedControl label={tr("Show")} className="w-full max-w-sm" value={tab} options={TABS} onChange={setTab} />
          {tab === "Done" ? <DoneList /> : <OpenList repeatingOnly={tab === "Repeating"} addButton={addButton} />}
        </>
      )}
    </>
  );
}

function OpenList({ repeatingOnly, addButton }: { repeatingOnly: boolean; addButton: React.ReactNode }) {
  const { open, today } = useTasks();
  const tasks = repeatingOnly ? open.filter((t) => t.repeat) : open;
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={ListTodo}
        title={repeatingOnly ? tr("No repeating to-dos") : tr("No open to-dos")}
        description={repeatingOnly ? tr("Pick a repeat when you add a to-do, like every week or the 1st of each month.") : tr("Add a to-do. It can be one-off or repeat, like every 3 days or once a year.")}
        action={<TaskFormDialog trigger={addButton} />}
      />
    );
  }
  if (repeatingOnly) {
    return (
      <Card className="px-5 py-3 md:px-7">
        <ul aria-label={tr("Repeating to-dos")}>{tasks.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
      </Card>
    );
  }
  const shown = SECTIONS.map((s) => ({ s, items: tasks.filter((t) => sectionOf(t, today) === s) })).filter((x) => x.items.length > 0);
  return (
    <Card className="px-5 py-5 md:px-7">
      {shown.map(({ s, items }, i) => (
        <section key={s} aria-label={tr(s)}>
          <Heading warn={s === "Overdue"} first={i === 0}>{tr(s)}</Heading>
          <ul>{items.map((t) => <TaskRow key={t.id} task={t} hideToday={s === "Today"} />)}</ul>
        </section>
      ))}
    </Card>
  );
}

function DoneList() {
  const { version, today } = useTasks();
  const res = useApi<{ today: string; done: TaskTick[] }>("/tasks/done", version);
  if (!res.data) return res.error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load what you’ve done. {error}", { error: res.error })}</p> : <TasksListSkeleton />;
  if (res.data.done.length === 0) return <EmptyState icon={ListTodo} title={tr("Nothing done yet")} description={tr("To-dos you tick off in the last 30 days show here.")} />;
  const byDay = new Map<string, TaskTick[]>();
  for (const t of res.data.done) byDay.set(t.doneOn, [...(byDay.get(t.doneOn) ?? []), t]);
  return (
    <Card className="px-5 py-5 md:px-7">
      {[...byDay].map(([day, ticks], i) => (
        <section key={day} aria-label={dayLabel(day, today)}>
          <Heading first={i === 0}>{dayLabel(day, today)}</Heading>
          <ul>
            {ticks.map((t) => (
              <li key={t.id} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                <span className="min-w-0 flex-1 text-muted-foreground line-through">{t.title}</span>
                {t.due && t.due !== t.doneOn && <span className="whitespace-nowrap text-sm text-muted-foreground">{tr("Was due {date}", { date: formatShortDate(t.due) })}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}
