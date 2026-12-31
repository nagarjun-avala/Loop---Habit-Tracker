"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { HABIT_COLUMNS } from "@/components/habits/habit-columns";
import { cn } from "@/lib/utils";
import { DeviceRowsSkeleton, HabitAnalyticsSkeleton, HeatmapSkeleton, MonthCalendarSkeleton, RateRowsSkeleton, WeekStripSkeleton, WeeklyBarsSkeleton } from "./blocks";
import {
  HabitGroupSkeleton,
  HeaderSkeleton,
  LoadingAnnouncement,
  SectionCardSkeleton,
  StatCardSkeleton,
  StatGridSkeleton,
  detailWidth,
  nameWidth,
} from "./parts";

/** Today's habit list placeholder, also used on its own while another day loads. */
export function TodayHabitsSkeleton() {
  return (
    <div aria-hidden>
      <HabitGroupSkeleton rows={2} first />
      <HabitGroupSkeleton rows={2} start={2} />
      <HabitGroupSkeleton rows={1} start={4} />
    </div>
  );
}

/** The row of tabs on Today and Analytics. */
function TabsSkeleton() {
  return <Skeleton className="h-[52px] rounded-xl md:h-12" />;
}

export function TodaySkeleton() {
  return (
    <>
      <LoadingAnnouncement what="today’s habits" />
      <HeaderSkeleton />
      <WeekStripSkeleton />
      <TabsSkeleton />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="px-5 pb-5 pt-3 md:px-7">
          <div className="flex items-center justify-between pt-3.5">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
          <TodayHabitsSkeleton />
        </Card>
        <aside className="flex flex-col gap-6">
          <Card className="flex flex-col items-center gap-3">
            {/* the progress ring: a hollow circle the same size as the real one */}
            <div className="skeleton h-[140px] w-[140px] rounded-full [mask:radial-gradient(circle,transparent_54px,#000_55px)]" aria-hidden />
            <Skeleton className="h-4 w-44" />
          </Card>
          <StatCardSkeleton />
          <StatCardSkeleton highlight />
        </aside>
      </div>
    </>
  );
}

/** One row on the Habits page: drag handle, badge, name, how often, last 7 days, streak, and three buttons. */
function ManageRowSkeleton({ index }: { index: number }) {
  return (
    <li className={cn("flex items-center gap-1 border-b border-muted py-2 last:border-0", HABIT_COLUMNS)}>
      <div className="flex min-w-0 flex-1 items-center gap-0.5">
        <Skeleton className="-ml-1 mr-2 h-5 w-3 shrink-0 rounded" />
        <Skeleton className="mr-2 hidden h-7 w-7 shrink-0 rounded-lg sm:block lg:max-xl:hidden" />
        <div className="min-w-0 flex-1 py-0.5">
          <Skeleton className={cn("h-4", nameWidth(index + 1))} />
          <Skeleton className={cn("mt-2 h-3.5", detailWidth(index + 2))} />
        </div>
      </div>
      <Skeleton className="hidden h-4 w-24 lg:block" />
      <div className="hidden gap-1.5 xl:flex">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-2.5 w-2.5 rounded-full" />
        ))}
      </div>
      <Skeleton className="ml-auto hidden h-4 w-16 sm:block" />
      <div className="flex shrink-0 justify-end gap-1">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="m-1 h-8 w-8 rounded-xl" />
        ))}
      </div>
    </li>
  );
}

export function HabitsSkeleton() {
  let row = 0;
  return (
    <>
      <LoadingAnnouncement what="your habits" />
      <HeaderSkeleton titleWidth="w-56 md:w-72" />
      <div className="flex flex-col gap-6">
        {[3, 2, 2].map((rows, g) => (
          <Card key={g} className="px-4 py-4 min-[360px]:px-5 md:px-6">
            <div className="py-2">
              <Skeleton className="h-3.5 w-24" />
            </div>
            <ul>
              {Array.from({ length: rows }, () => {
                const i = row++;
                return <ManageRowSkeleton key={i} index={i} />;
              })}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}

export function AnalyticsSkeleton() {
  return (
    <>
      <LoadingAnnouncement what="analytics" />
      <HeaderSkeleton titleWidth="w-48 md:w-60" />
      <TabsSkeleton />
      <StatGridSkeleton />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCardSkeleton titleWidth="w-28">
          <div className="min-h-[230px]">
            <WeeklyBarsSkeleton />
          </div>
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-36">
          <HeatmapSkeleton />
        </SectionCardSkeleton>
      </div>
      <SectionCardSkeleton titleWidth="w-24">
        <HabitAnalyticsSkeleton />
      </SectionCardSkeleton>
      <SectionCardSkeleton titleWidth="w-28">
        <RateRowsSkeleton />
      </SectionCardSkeleton>
    </>
  );
}

/** The habit history page. The page itself passes its real back link, so you can leave while it loads. */
export function HistorySkeleton({ backLink }: { backLink?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <LoadingAnnouncement what="this habit’s history" />
      <div>
        {backLink ?? <Skeleton className="h-5 w-24" />}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <Skeleton className="h-8 w-48 md:h-11 md:w-64" />
              <Skeleton className="mt-2 h-4 w-56 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-11 w-[120px] rounded-xl" />
        </div>
      </div>
      <StatGridSkeleton />
      <SectionCardSkeleton titleWidth="w-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-11 w-40 rounded-xl" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-11 w-11 rounded-xl" />
          </div>
        </div>
        <div className="mt-5">
          <MonthCalendarSkeleton />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          {[16, 14, 20, 16, 18].map((w, i) => (
            <Skeleton key={i} className="h-3.5" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      </SectionCardSkeleton>
    </div>
  );
}

function FieldSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex max-w-xs flex-col gap-2", className)}>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-11 w-full rounded-xl" />
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <>
      <LoadingAnnouncement what="settings" />
      <HeaderSkeleton buttons={1} titleWidth="w-44 md:w-52" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <SectionCardSkeleton titleWidth="w-20">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
          <FieldSkeleton className="mt-4" />
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-32">
          <Skeleton className="h-11 w-full max-w-xs rounded-xl" />
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-36">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-7 w-12 rounded-full" />
          </div>
          <FieldSkeleton className="mt-4" />
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-24">
          <div className="flex flex-wrap gap-3">
            {[132, 156, 108].map((w) => (
              <Skeleton key={w} className="h-11 rounded-xl" style={{ width: w }} />
            ))}
          </div>
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-32">
          <div className="grid grid-cols-2 gap-3">
            <FieldSkeleton />
            <FieldSkeleton />
          </div>
        </SectionCardSkeleton>
        <SectionCardSkeleton titleWidth="w-44">
          <DeviceRowsSkeleton />
        </SectionCardSkeleton>
      </div>
    </>
  );
}

/** The Tasks page's list while it loads. */
export function TasksListSkeleton() {
  return (
    <Card className="px-5 py-5 md:px-7" aria-hidden>
      {[2, 3].map((rows, g) => (
        <div key={g} className={g ? "mt-5" : ""}>
          <Skeleton className="h-3.5 w-20" />
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-3 border-b py-3 last:border-b-0">
              <Skeleton className="h-[30px] w-[30px] shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className={cn("h-4", nameWidth(g * 3 + i))} />
                <Skeleton className={cn("h-3", detailWidth(g * 3 + i))} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </Card>
  );
}

export function TasksSkeleton() {
  return (
    <>
      <LoadingAnnouncement what="your to-dos" />
      <HeaderSkeleton titleWidth="w-32 md:w-40" />
      <Skeleton className="h-11 w-full max-w-sm rounded-xl" />
      <TasksListSkeleton />
    </>
  );
}

/** The placeholder for whichever page is loading, chosen by its path. */
export function PageSkeleton({ pathname }: { pathname: string }) {
  if (pathname === "/habits") return <HabitsSkeleton />;
  if (pathname.startsWith("/habits/")) return <HistorySkeleton />;
  if (pathname === "/analytics") return <AnalyticsSkeleton />;
  if (pathname === "/settings") return <SettingsSkeleton />;
  if (pathname === "/tasks") return <TasksSkeleton />;
  if (pathname === "/money") return <MoneySkeleton />;
  if (pathname === "/money/goals") return <GoalsSkeleton />;
  if (pathname.startsWith("/money/goals/")) return <GoalSkeleton />;
  if (pathname === "/review") return <ReviewSkeleton />;
  return <TodaySkeleton />;
}

/** The Money page: month title with arrows, four figures, the category and daily cards, budgets and coming up. */
export function MoneySkeleton() {
  return (
    <>
      <LoadingAnnouncement what="your money" />
      <HeaderSkeleton titleWidth="w-64 md:w-[340px]" />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[108px] rounded-3xl" />)}</div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6"><Skeleton className="h-80 rounded-3xl" /><Skeleton className="h-56 rounded-3xl" /></div>
        <div className="flex flex-col gap-6"><Skeleton className="h-64 rounded-3xl" /><Skeleton className="h-48 rounded-3xl" /></div>
      </div>
    </>
  );
}

/** Money → Goals: title and tabs, three figures, the goals, and the side cards. */
export function GoalsSkeleton() {
  return (
    <>
      <HeaderSkeleton titleWidth="w-32" />
      <GoalsSkeletonBody />
    </>
  );
}

export function GoalsSkeletonBody() {
  return (
    <>
      <LoadingAnnouncement what="your goals" />
      <div className="grid grid-cols-2 gap-3 max-sm:[&>*:first-child]:col-span-2 sm:grid-cols-3 md:gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[108px] rounded-3xl" />)}</div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 rounded-3xl" />)}</div>
        <Skeleton className="h-56 rounded-3xl" />
      </div>
    </>
  );
}

/** One goal: its badge and name, the chart card with the history under it, and the side cards. */
export function GoalSkeleton() {
  return (
    <>
      <HeaderSkeleton titleWidth="w-56" />
      <GoalSkeletonBody />
    </>
  );
}

export function GoalSkeletonBody() {
  return (
    <>
      <LoadingAnnouncement what="this goal" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6"><Skeleton className="h-96 rounded-3xl" /><Skeleton className="h-72 rounded-3xl" /></div>
        <div className="flex flex-col gap-6"><Skeleton className="h-60 rounded-3xl" /><Skeleton className="h-32 rounded-3xl" /></div>
      </div>
    </>
  );
}

/** The weekly review: the week with its arrows, the figures, two highlight cards, the habit grid and the side column. */
export function ReviewSkeleton() {
  return (
    <>
      <LoadingAnnouncement what="your week" />
      <HeaderSkeleton buttons={0} titleWidth="w-64 md:w-[360px]" />
      <ReviewBodySkeleton />
    </>
  );
}

export function ReviewBodySkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[126px] rounded-3xl" />)}</div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2"><Skeleton className="h-64 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-96 rounded-3xl" />
        <div className="flex flex-col gap-6"><Skeleton className="h-60 rounded-3xl" /><Skeleton className="h-40 rounded-3xl" /></div>
      </div>
    </>
  );
}
