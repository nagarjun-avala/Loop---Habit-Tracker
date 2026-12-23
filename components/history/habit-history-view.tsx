"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { HabitBadge } from "@/components/habits/habit-badge";
import { HabitCalendarDialog } from "@/components/habits/habit-calendar-dialog";
import { StatCard } from "@/components/habits/stat-card";
import { MonthCalendarSkeleton, YearGridSkeleton } from "@/components/skeletons/blocks";
import { ShareDialog } from "@/components/shared/share-dialog";
import { SharedPanel } from "@/components/shared/shared-panel";
import { HistorySkeleton } from "@/components/skeletons/page-skeletons";
import type { HabitHistory, StreakRun, Tally } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { formatDay, formatMonth, shiftMonth } from "@/lib/calendar";
import { habitFromDto } from "@/lib/habit-mapper";
import { useHabits } from "@/lib/habits-context";
import { goalText, describeSchedule } from "@/lib/schedule";
import { useShared } from "@/lib/shared-context";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { BREAK_LEGEND, BREAK_STATUS_LABEL, LEGEND, STATUS_CLASS, STATUS_LABEL } from "./day-status";
import { MonthCalendar } from "./month-calendar";
import { YearGrid } from "./year-grid";
import { countOf, msgs, tr, trn } from "@/lib/i18n";

const VIEWS = msgs("Month", "Year");
type View = (typeof VIEWS)[number];

const rateText = (t: Tally) => (t.rate === null ? "–" : `${t.rate}%`);
const describeTally = (t: Tally, breaking = false) => (t.expected ? breaking ? trn(t.expected, "{done} of {n} day clean", "{done} of {n} days clean", { done: t.done }) : trn(t.expected, "{done} of {n} day done", "{done} of {n} days done", { done: t.done }) : tr("Nothing expected yet"));
const runRange = (r: StreakRun) => (r.from === r.to ? formatDay(r.from) : `${formatDay(r.from)} – ${formatDay(r.to)}`);

/** One habit's history: streaks, all-time and yearly rates, and a month or whole-year calendar coloured by what happened each day. */
export function HabitHistoryView({ id }: { id: string }) {
  const { version } = useHabits();
  const { user } = useAuth();
  const { shares, status: sharedStatus } = useShared();
  const share = shares.find((s) => s.habitId === id);
  const weekStartsOn = user?.weekStartsOn ?? 1;
  const [view, setView] = React.useState<View>("Month");
  // empty until the user moves: the server's "today" (in their time zone) decides the month to start on
  const [picked, setMonth] = React.useState("");
  const { data, error } = useApi<HabitHistory>(`/habits/${id}/history${picked ? `?year=${picked.slice(0, 4)}` : ""}`, version);
  const month = picked || data?.today.slice(0, 7) || "";
  const year = Number(month.slice(0, 4));

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <p role="alert" className="rounded-2xl border bg-card px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {tr("Couldn’t load this habit’s history. {error}", { error })}
        </p>
      </div>
    );
  }
  if (!data) return <HistorySkeleton backLink={<BackLink />} />;

  const habit = habitFromDto(data.habit);
  const { allTime } = data;
  const best = allTime.bestStreak;
  const goal = habit.goal;
  const breaking = habit.kind === "break";
  const labels = breaking ? BREAK_STATUS_LABEL : STATUS_LABEL;
  const ready = data.year === year; // a new year is on its way; keep showing the last one until it lands
  const minMonth = `${data.firstYear}-01`;
  const maxMonth = data.today.slice(0, 7);
  const clamp = (m: string) => (m < minMonth ? minMonth : m > maxMonth ? maxMonth : m);
  const step = view === "Month" ? 1 : 12;
  const prev = clamp(shiftMonth(month, -step));
  const next = clamp(shiftMonth(month, step));
  const monthTally = data.months.find((m) => m.month === month);
  const amountText = (amount: number | undefined) => (goal && amount !== undefined ? ` · ${tr("{amount} in all", { amount: `${amount}${goal.unit ? ` ${goal.unit}` : ""}` })}` : "");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink />
        <header className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} breaking={breaking} />
            <div className="min-w-0">
              <h1 className="break-words text-3xl font-semibold md:text-[40px] md:leading-tight">{habit.name}</h1>
              <p className="text-sm text-muted-foreground">
                {breaking ? `${tr("Habit to break")} · ${tr("Clean since {date}", { date: formatDay(data.startDate) })}` : (
                  [describeSchedule(habit.schedule), goal && tr("Goal {goal}", { goal: goalText(goal) }), tr("Since {date}", { date: formatDay(data.startDate) })].filter(Boolean).join(" · ")
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!breaking && !share && sharedStatus === "ready" && (
              <ShareDialog habits={[habit]} trigger={<Button variant="outline"><UserPlus className="h-4 w-4" aria-hidden /> {tr("Share")}</Button>} />
            )}
            <HabitCalendarDialog
              habit={habit}
              historyLink={false}
              trigger={
                <Button variant="outline">
                  <CalendarDays className="h-4 w-4" aria-hidden /> {tr("Edit days")}
                </Button>
              }
            />
          </div>
        </header>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
        <StatCard label={breaking ? tr("Clean run") : tr("Current streak")} value={countOf(allTime.currentStreak, allTime.streakUnit)} caption={allTime.currentStreak > 0 ? tr("Keep it going") : breaking ? tr("A new run starts tomorrow") : tr("Start a new one today")} />
        <StatCard tone="highlight" label={breaking ? tr("Best clean run") : tr("Best streak ever")} value={best ? countOf(best.length, best.unit) : "–"} caption={best ? runRange(best) : breaking ? tr("No clean days yet") : tr("No check-ins yet")} />
        <StatCard label={tr("All time")} value={rateText(allTime)} caption={tr("{count} since {date}", { count: countOf(allTime.checkIns, breaking ? "clean day" : "check-in"), date: formatDay(data.startDate) })} />
        <StatCard label={String(data.year)} value={rateText(data.yearTotal)} caption={describeTally(data.yearTotal, breaking)} />
      </div>

      {share && <SharedPanel key={share.id} share={share} />}

      <SectionCard title={tr("History")} description={breaking ? tr("Every day is clean unless you logged a slip") : tr("Skipped days and days off never count against you")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl label={tr("Show")} value={view} options={VIEWS} onChange={setView} className="w-40" />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={view === "Month" ? tr("Previous month") : tr("Previous year")} disabled={prev === month} onClick={() => setMonth(prev)}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </Button>
            <p className="min-w-36 text-center font-display text-lg font-semibold" aria-live="polite">
              {view === "Month" ? formatMonth(month) : year}
            </p>
            <Button variant="ghost" size="icon" aria-label={view === "Month" ? tr("Next month") : tr("Next year")} disabled={next === month} onClick={() => setMonth(next)}>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </Button>
          </div>
        </div>

        <div className="mt-5" aria-busy={!ready}>
          {!ready ? (
            view === "Month" ? <MonthCalendarSkeleton /> : <YearGridSkeleton />
          ) : view === "Month" ? (
            <>
              <MonthCalendar month={month} days={data.days} weekStartsOn={weekStartsOn} goal={goal} today={data.today} breaking={breaking} />
              {monthTally && (
                <p className="mt-4 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{rateText(monthTally)}</span> · {describeTally(monthTally, breaking)}
                  {amountText(monthTally.amount)}
                </p>
              )}
            </>
          ) : (
            <>
              <YearGrid months={data.months} days={data.days} weekStartsOn={weekStartsOn} onPickMonth={(m) => { setMonth(clamp(m)); setView("Month"); }} />
              <p className="mt-4 text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{rateText(data.yearTotal)}</span> · {describeTally(data.yearTotal, breaking)}
                {amountText(data.yearTotal.amount)}
              </p>
            </>
          )}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground" aria-label={tr("Legend")}>
          {(breaking ? BREAK_LEGEND : LEGEND).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("h-3.5 w-3.5 rounded-[4px]", STATUS_CLASS[s])} />
              {tr(labels[s])}
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/analytics" className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {tr("Analytics")}
    </Link>
  );
}
