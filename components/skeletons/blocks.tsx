import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { detailWidth, nameWidth } from "./parts";

/** Matches WeekStrip: the range and arrows above seven day tiles. */
export function WeekStripSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <div className="flex h-9 items-center justify-between">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <div className="grid grid-cols-7 gap-1 min-[360px]:gap-1.5 md:gap-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border bg-card md:h-[92px]">
            <Skeleton className="h-3 w-6" />
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-3 w-7" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Bars of different heights read as "a chart is coming" better than seven equal blocks.
const BAR_HEIGHTS = [55, 80, 40, 95, 65, 30, 70];

/** Matches WeeklyBars. */
export function WeeklyBarsSkeleton() {
  return (
    <div className="flex items-end gap-2 md:gap-3" aria-hidden>
      {BAR_HEIGHTS.map((h, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-2">
          <Skeleton className="h-4 w-7" />
          <div className="flex h-[168px] w-full items-end rounded-xl bg-track">
            <Skeleton className="w-full rounded-xl" style={{ height: `${h}%` }} />
          </div>
          <Skeleton className="h-4 w-7" />
        </div>
      ))}
    </div>
  );
}

/** Matches Heatmap: 12 weeks of squares, with the legend underneath. */
export function HeatmapSkeleton() {
  return (
    <div className="mx-auto w-full max-w-lg" aria-hidden>
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-1">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="flex items-center">{i % 2 === 0 && i < 6 ? <Skeleton className="h-2.5 w-6" /> : <span className="w-6" />}</span>
          ))}
        </div>
        <div className="grid flex-1 auto-cols-fr grid-flow-col grid-rows-7 gap-1">
          {Array.from({ length: 84 }, (_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-[4px]" />
          ))}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Skeleton className="h-3.5 w-40" />
      </div>
    </div>
  );
}

/** Matches HabitRateRow on Analytics. */
export function RateRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-muted py-3 last:border-0">
          <Skeleton className="-mr-1 h-9 w-9 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <Skeleton className={cn("h-4", nameWidth(i))} />
            <Skeleton className={cn("mt-2 h-3.5", detailWidth(i))} />
          </div>
          <Skeleton className="hidden h-2.5 w-32 rounded-full sm:block md:w-48" />
          <Skeleton className="h-4 w-12" />
        </li>
      ))}
    </ul>
  );
}

/** Matches MonthCalendar: weekday labels over five weeks of day tiles. */
export function MonthCalendarSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-2 grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="mx-auto h-3 w-6" />
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="h-11 rounded-xl md:h-14" />
        ))}
      </div>
      <Skeleton className="mt-4 h-4 w-56" />
    </div>
  );
}

/** Matches the signed-in devices list on Settings. */
export function DeviceRowsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <ul aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3 border-b border-muted py-2 last:border-0">
          <Skeleton className="h-5 w-5 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <Skeleton className={cn("h-4", i === 0 ? "w-48" : "w-36")} />
            <Skeleton className="mt-2 h-3.5 w-64 max-w-full" />
          </div>
          {i > 0 && <Skeleton className="h-9 w-[88px] shrink-0 rounded-xl" />}
        </li>
      ))}
    </ul>
  );
}

/** Matches YearGrid: twelve small months. */
export function YearGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 12 }, (_, m) => (
        <div key={m} className="p-1">
          <div className="mb-2 flex justify-between">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-4 w-8" />
          </div>
          <div className="grid grid-cols-7 gap-[3px]">
            {Array.from({ length: 35 }, (_, i) => (
              // plain tiles: 420 sweeping blocks would be a lot of animation for very little
              <span key={i} className="aspect-square rounded-[3px] bg-muted" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Matches the Habits card's body on Analytics: three tiles, the trend, and two panels. */
export function HabitAnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="h-52 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
    </div>
  );
}
