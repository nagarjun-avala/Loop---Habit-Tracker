"use client";

import * as React from "react";
import { CircleCheck, Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TodayHabitsSkeleton } from "@/components/skeletons/page-skeletons";
import { ThemeToggle } from "@/components/theme-toggle";
import { ReviewTodayCards } from "@/components/review/today-cards";
import type { Overview, WeekResponse } from "@/lib/api-types";
import { addDaysISO, formatLongDate, formatShortDate } from "@/lib/calendar";
import { describeDelta } from "@/lib/compare";
import { groupOrder } from "@/lib/constants";
import { counts, isRestDay } from "@/lib/schedule";
import { useHabits } from "@/lib/habits-context";
import { useSettings } from "@/lib/settings-context";
import { useSharedOn } from "@/lib/shared-context";
import { useApi } from "@/lib/use-api";
import { useDayHabits } from "@/lib/use-day-habits";
import { useNow } from "@/lib/use-now";
import { AddHabitDialog } from "./add-habit-dialog";
import { DailyProgressCard } from "./daily-progress-card";
import { BreakCard } from "@/components/breaks/break-card";
import { BreakRow } from "./break-row";
import { HabitGroup } from "./habit-group";
import { StatCard } from "./stat-card";
import { WeekStrip } from "./week-strip";
import { NewYear } from "@/components/new-year/new-year";
import { MoodCard } from "@/components/mood/mood-card";
import { PeriodCard } from "@/components/period/period-card";
import { WaterCard } from "@/components/water/water-card";
import { SleepCard } from "@/components/sleep/sleep-card";
import { MoneyCard } from "@/components/money/money-card";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { ComingUpCard, TodayTasksCard } from "@/components/tasks/today-tasks-card";
import { TabPanel, Tabs, useTab } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { tasksLeft, useTasks } from "@/lib/tasks-context";
import { countOf, msg, tr, trn } from "@/lib/i18n";

const TABS = [
  { id: "habits", label: msg("Habits") },
  { id: "tasks", label: msg("To-dos") },
  { id: "mood", label: msg("Mood") },
  { id: "period", label: msg("Period") },
  { id: "water", label: msg("Water") },
  { id: "sleep", label: msg("Sleep") },
  { id: "money", label: msg("Money") },
] as const;

export function TodayView() {
  const { today, habits: todayHabits, version } = useHabits();
  const { settings } = useSettings();
  const { greeting, dateLabel } = useNow();
  const name = settings.name.trim();

  // The day being looked at (null = today) and which week the strip shows (null = the week of that day).
  const [picked, setPicked] = React.useState<string | null>(null);
  const [anchor, setAnchor] = React.useState<string | null>(null);
  const date = picked ?? today;

  const day = useDayHabits(date);
  const tasks = useTasks();
  const shared = useSharedOn(date);
  const week = useApi<WeekResponse>(date ? `/analytics/week?date=${anchor ?? date}` : null, version);
  const overview = useApi<Overview>("/analytics/overview", version);

  const isPast = !day.isToday;
  // the money card is about today only
  const { overdue, dueToday } = tasksLeft(tasks.open, tasks.today);
  // an earlier day's Tasks tab shows that day, so what's left today isn't counted on it
  const left = isPast ? 0 : overdue.length + dueToday.length;
  const tabs = TABS.filter((t) => (t.id !== "mood" || settings.moodEnabled) && (t.id !== "period" || settings.periodEnabled) && (t.id !== "money" || !isPast)).map((t) =>
    t.id === "tasks" ? { ...t, count: { n: left, text: trn(left, "{n} to-do is still open", "{n} to-dos are still open") } } : t
  );
  const [tab, setTab] = useTab(tabs);
  // the side column goes with the habits; on a phone it would only sit under the other tabs
  const side = tab === "habits" ? "" : "max-lg:hidden";
  const habits = day.habits;
  // What counts today: habits that are expected, or that you did anyway. Rest days and "N a week" habits with slack don't.
  const counted = habits.filter(counts);
  const rest = habits.filter((h) => isRestDay(h) && !h.onBreak);
  // habits to break get their own section: there's nothing to tick, only a slip to log
  const breaking = habits.filter((h) => h.kind === "break");
  // habits a break pauses go last, on their own
  const pausedHabits = habits.filter((h) => h.onBreak);
  const listed = habits.filter((h) => !isRestDay(h) && !h.onBreak && h.kind !== "break");
  const done = habits.filter((h) => h.done).length;
  const nextUp = isPast ? undefined : counted.find((h) => !h.done && h.kind !== "break");
  // compare streaks in days so a 4-week streak can beat a 10-day one
  const inDays = (h: { streak: number; streakUnit: string }) => (h.streakUnit === "week" ? h.streak * 7 : h.streak);
  const longest = todayHabits.length ? todayHabits.reduce((a, b) => (inDays(b) > inDays(a) ? b : a)) : undefined;
  const weekDays = week.data?.days ?? [];
  const showsCurrentWeek = weekDays.some((d) => d.isToday);

  // the selected day's percentage updates instantly as you tick things off
  const days = weekDays.map((d) => (d.isoDate === date && !day.loading ? { ...d, total: counted.length, percent: counted.length ? Math.round((done / counted.length) * 100) : 0 } : d));

  const backToToday = () => {
    setPicked(null);
    setAnchor(null);
  };
  const shiftWeek = (delta: number) => setAnchor(addDaysISO(anchor ?? date, delta * 7));

  const addButton = <Button><Plus className="h-4 w-4" aria-hidden /> {tr("Add habit")}</Button>;

  return (
    <>
      {!isPast && <NewYear />}
      <PageHeader
        eyebrow={isPast ? tr("Editing a past day") : dateLabel}
        title={isPast ? formatLongDate(date) : name ? tr("{greeting}, {name}. Let’s build the day.", { greeting, name }) : tr("{greeting}. Let’s build the day.", { greeting })}
        actions={
          <>
            {isPast && (
              <Button variant="outline" onClick={backToToday}>
                <Undo2 className="h-4 w-4" aria-hidden /> {tr("Back to today")}
              </Button>
            )}
            <ThemeToggle />
            <TaskFormDialog defaultDate={date} trigger={<Button variant="outline"><Plus className="h-4 w-4" aria-hidden /> {tr("Add to-do")}</Button>} />
            <AddHabitDialog trigger={addButton} />
          </>
        }
      />

      <WeekStrip
        days={days}
        selected={date}
        onSelect={(iso) => setPicked(iso === today ? null : iso)}
        onPrev={() => shiftWeek(-1)}
        onNext={() => shiftWeek(1)}
        nextDisabled={showsCurrentWeek}
      />

      <Tabs label={tr("Sections of the day")} tabs={tabs} active={tab} onSelect={setTab} />

      {/* Last week's review and this week's focus come first on a phone, and at the top of the side column on wider screens */}
      <div className="grid grid-cols-1 items-start gap-x-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        <div className={cn("min-w-0 lg:col-start-2", side)}>
          {today && !isPast && <ReviewTodayCards today={today} className="mb-6" />}
        </div>
        <div className="flex min-w-0 flex-col lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <TabPanel id="habits" active={tab}>
            {today && !isPast && <BreakCard />}
            {!longest ? (
              <EmptyState
                icon={CircleCheck}
                title={tr("Nothing to do today")}
                description={tr("Add a habit to start building your streaks.")}
                action={<AddHabitDialog trigger={addButton} />}
              />
            ) : (
              <Card className="px-5 pb-5 pt-3 md:px-7">
                <div className="flex items-center justify-between pt-3.5">
                  <h2 className="text-[22px] font-semibold">{isPast ? tr("Habits on {date}", { date: formatShortDate(date) }) : tr("Today’s habits")}</h2>
                  <span className="text-sm text-muted-foreground">{tr("Last 7 days →")}</span>
                </div>
                {day.error ? (
                  <p role="alert" className="py-6 text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load that day. {error}", { error: day.error })}</p>
                ) : day.loading ? (
                  <div aria-busy="true">
                    <span className="sr-only" role="status">{tr("Loading…")}</span>
                    <TodayHabitsSkeleton />
                  </div>
                ) : habits.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">{tr("No habits existed on this day yet.")}</p>
                ) : (
                  <>
                    {groupOrder.map((g) => <HabitGroup key={g} title={tr(g)} habits={listed.filter((h) => h.group === g)} onToggle={day.toggle} onAmount={day.setAmount} onSkip={day.toggleSkip} onNote={day.setNote} shared={shared} past={isPast} />)}
                    <HabitGroup title={isPast ? tr("Not scheduled that day") : tr("Not scheduled today")} habits={rest} onToggle={day.toggle} onAmount={day.setAmount} onNote={day.setNote} shared={shared} past={isPast} />
                    {breaking.length > 0 && (
                      <section aria-label={tr("Breaking")}>
                        <h3 className="mb-1.5 mt-[18px] text-[15px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{tr("Breaking")}</h3>
                        <ul>
                          {breaking.map((h) => <BreakRow key={h.id} habit={h} onSlip={day.setSlip} onNote={day.setNote} today={!isPast} />)}
                        </ul>
                      </section>
                    )}
                    <HabitGroup title={tr("Paused##habits")} habits={pausedHabits} onToggle={day.toggle} onAmount={day.setAmount} onSkip={day.toggleSkip} onNote={day.setNote} shared={shared} past={isPast} />
                  </>
                )}
              </Card>
            )}
          </TabPanel>
          <TabPanel id="tasks" active={tab}>
            {today && <TodayTasksCard date={date} />}
            {!isPast && <ComingUpCard />}
          </TabPanel>
          {settings.moodEnabled && <TabPanel id="mood" active={tab}>{today && <MoodCard key={date} date={date} today={today} />}</TabPanel>}
          {settings.periodEnabled && <TabPanel id="period" active={tab}>{today && <PeriodCard key={date} date={date} />}</TabPanel>}
          <TabPanel id="water" active={tab}>{today && <WaterCard date={date} today={today} />}</TabPanel>
          <TabPanel id="sleep" active={tab}>{today && <SleepCard date={date} />}</TabPanel>
          {!isPast && <TabPanel id="money" active={tab}><MoneyCard /></TabPanel>}
        </div>

        {longest && (
          <aside className={cn("mt-6 flex flex-col gap-6 lg:col-start-2 lg:row-start-2 lg:mt-0", side)}>
            <DailyProgressCard done={done} total={counted.length} nextUp={nextUp} past={isPast} />
            <StatCard label={tr("Longest active streak")} value={countOf(longest.streak, longest.streakUnit)} caption={longest.name} />
            <StatCard
              tone="highlight"
              label={tr("This week")}
              value={overview.data?.completionRate != null ? `${overview.data.completionRate}%` : "–"}
              caption={overview.data ? describeDelta(overview.data.delta) : ""}
              loading={!overview.data && !overview.error}
            />
          </aside>
        )}
      </div>
    </>
  );
}
