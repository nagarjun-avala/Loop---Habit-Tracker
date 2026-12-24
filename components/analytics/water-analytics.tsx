"use client";

import { formatDayMonth, formatHourTick, formatWeekdayShort, weekdayName, weekdayNarrow } from "@/lib/format";
import * as React from "react";
import { Droplet } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionError, SectionNote } from "@/components/ui/section-note";
import { WaterOff } from "@/components/water/water-off";
import { Skeleton } from "@/components/ui/skeleton";
import { RANGE_OPTIONS } from "./ranges";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { cn } from "@/lib/utils";
import { litres, to12h, type WaterOverview, type WaterStats } from "@/lib/water";
import { tr, trn, trSpan } from "@/lib/i18n";


interface Bar {
  key: string;
  label: string;
  /** Shown under the bar, or empty. */
  tick: string;
  totalMl: number;
  targetMl: number | null;
  met: boolean;
  current: boolean;
  tracked: boolean;
}

/**
 * One bar per day; the year view shows one bar per week (the average logged day that week) so bars stay readable. Days or weeks
 * before the first drink ever logged are left off, so a new tracker isn't a mostly empty chart.
 */
function barsFor(stats: WaterStats): Bar[] {
  const days = stats.days;
  const last = days.length - 1;
  let bars: Bar[];
  if (stats.rangeDays <= 90) {
    bars = days.map((d, i) => ({
      key: d.date,
      label: formatShortDate(d.date),
      tick: "",
      totalMl: d.totalMl,
      targetMl: d.targetMl,
      met: d.targetMl !== null && d.totalMl >= d.targetMl,
      current: i === last,
      tracked: d.tracked,
    }));
  } else {
    bars = [];
    for (let end = last; end >= 0; end -= 7) {
      const week = days.slice(Math.max(0, end - 6), end + 1).filter((d) => d.tracked);
      const first = days[Math.max(0, end - 6)]!;
      const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
      const targets = week.map((d) => d.targetMl).filter((t): t is number => t !== null);
      const totalMl = avg(week.map((d) => d.totalMl));
      const targetMl = targets.length ? avg(targets) : null;
      bars.unshift({ key: first.date, label: tr("Week of {date}", { date: formatShortDate(first.date) }), tick: "", totalMl, targetMl, met: targetMl !== null && totalMl >= targetMl, current: end === last, tracked: week.length > 0 });
    }
  }
  const firstTracked = bars.findIndex((b) => b.tracked);
  if (firstTracked > 0) bars = bars.slice(Math.min(firstTracked, Math.max(0, bars.length - 7)));

  const n = bars.length;
  const weekly = stats.rangeDays > 90;
  const every = weekly ? Math.max(1, Math.ceil(n / 8)) : n <= 7 ? 1 : 7;
  bars.forEach((b, i) => {
    const fromEnd = n - 1 - i;
    if (!weekly && i === n - 1) b.tick = tr("Today");
    else if (fromEnd % every === 0 && (weekly || fromEnd >= 3 || n <= 7)) {
      b.tick = weekly ? formatDayMonth(b.key) : n <= 7 ? formatWeekdayShort(b.key) : formatShortDate(b.key);
    }
  });
  return bars;
}

function DailyChart({ stats }: { stats: WaterStats }) {
  const bars = barsFor(stats);
  const W = 900, H = 230, top = 12, left = 40, bottom = 26;
  const targets = bars.map((b) => b.targetMl ?? 0);
  const max = Math.max(3000, ...bars.map((b) => b.totalMl), ...targets) * 1.08;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const bw = (W - left) / bars.length;
  const gap = Math.min(6, bw * 0.25);
  const ticks = [0, 1000, 2000, 3000, 4000, 5000].filter((t) => t <= max);
  // the target line: the latest day's target (it only moves with exercise and weather)
  const target = [...bars].reverse().find((b) => b.targetMl !== null)?.targetMl ?? null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={stats.rangeDays > 90 ? tr("Water per week") : tr("Water per day")}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="1" />
          <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">{tr("{litres} L", { litres: v / 1000 })}</text>
        </g>
      ))}
      {bars.map((b, i) =>
        b.tracked && b.totalMl > 0 ? (
          <rect key={b.key} x={left + i * bw + gap / 2} y={y(b.totalMl)} width={Math.max(1, bw - gap)} height={y(0) - y(b.totalMl)} rx={Math.min(4, bw / 4)}
            className={b.current ? "fill-sky-300 dark:fill-sky-800" : b.met ? "fill-sky-500" : "fill-sky-500/45"}>
            <title>{`${b.label}: ${b.targetMl ? tr("{amount} of {goal}", { amount: litres(b.totalMl), goal: litres(b.targetMl) }) : litres(b.totalMl)}`}</title>
          </rect>
        ) : null
      )}
      {target !== null && <line x1={left} x2={W} y1={y(target)} y2={y(target)} strokeDasharray="5 4" strokeWidth="1.5" className="stroke-foreground" />}
      {stats.averageMl !== null && <line x1={left} x2={W} y1={y(stats.averageMl)} y2={y(stats.averageMl)} strokeWidth="1.5" className="stroke-primary dark:stroke-success" />}
      {bars.map((b, i) => b.tick && <text key={`t${b.key}`} x={left + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" className="fill-muted-foreground">{b.tick}</text>)}
    </svg>
  );
}

function MiniBars({ title, caption, labels, names, values, target }: { title: string; caption: string; labels: string[]; names: string[]; values: (number | null)[]; target?: number | null }) {
  const max = Math.max(1, ...values.map((v) => v ?? 0), target ?? 0) * 1.1;
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">{title}</p>
      <ol className="relative mt-3 flex h-28 items-end gap-1.5" aria-label={title}>
        {target ? <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-foreground/50" style={{ bottom: `${(target / max) * 100}%` }} /> : null}
        {values.map((v, i) => (
          <li key={i} aria-label={`${names[i]}: ${v === null ? tr("no data") : litres(v)}`} className="flex h-full flex-1 items-end">
            <div className="w-full rounded-md bg-sky-500/80" style={{ height: `${((v ?? 0) / max) * 100}%` }} />
          </li>
        ))}
      </ol>
      <div aria-hidden className="mt-1.5 flex gap-1.5 text-[11px] text-muted-foreground">{labels.map((l, i) => <span key={i} className="flex-1 text-center">{l}</span>)}</div>
      <p className="mt-2 text-[13px] text-muted-foreground">{caption}</p>
    </div>
  );
}

function Stat({ label, value, caption, highlight }: { label: string; value: string; caption: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-accent" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

function describeAverage(s: WaterStats, target: number | null) {
  if (s.averageMl === null) return tr("Shows once a full day is logged");
  const parts: string[] = [];
  if (target) parts.push(tr("{percent}% of target", { percent: Math.round((s.averageMl / target) * 100) }));
  if (s.previousAverageMl !== null) {
    const d = s.averageMl - s.previousAverageMl;
    const amount = litres(Math.abs(d));
    parts.push(
      Math.abs(d) < 50
        ? trSpan(s.rangeDays, "about the same as the year before", "about the same as the {days} days before")
        : d > 0
          ? trSpan(s.rangeDays, "up {amount} on the year before", "up {amount} on the {days} days before", { amount })
          : trSpan(s.rangeDays, "down {amount} on the year before", "down {amount} on the {days} days before", { amount })
    );
  }
  return parts.join(", ") || tr("Over the days you logged");
}

function timeCaption(slots: number[]) {
  const total = slots.reduce((a, b) => a + b, 0);
  if (!total) return tr("Shows once you’ve logged a few drinks.");
  const morning = slots.slice(0, 6).reduce((a, b) => a + b, 0); // before noon
  const evening = slots.slice(9).reduce((a, b) => a + b, 0); // from 6 PM
  if (morning / total > 0.55) return tr("Most of your water comes before noon.");
  if (evening / total > 0.35) return tr("A lot of your water comes late. Try more earlier in the day.");
  return tr("Spread fairly evenly through the day.");
}

function weekdayCaption(values: (number | null)[]) {
  const wk = [1, 2, 3, 4, 5].map((i) => values[i]).filter((v): v is number => v !== null);
  const we = [0, 6].map((i) => values[i]).filter((v): v is number => v !== null);
  if (!wk.length || !we.length) return tr("Shows once you’ve logged a full week.");
  const d = we.reduce((a, b) => a + b, 0) / we.length - wk.reduce((a, b) => a + b, 0) / wk.length;
  if (Math.abs(d) < 150) return tr("About the same every day of the week.");
  return d < 0 ? tr("Weekends run {points} lower than weekdays.", { points: litres(Math.abs(d)) }) : tr("Weekends run {points} higher than weekdays.", { points: litres(Math.abs(d)) });
}

/** The Water tab on the Analytics page. */
export function WaterAnalytics() {
  const { version } = useHabits();
  const [overview, setOverview] = React.useState<WaterOverview>();
  const [failed, setFailed] = React.useState(false);
  const enabled = !!overview?.settings?.enabled;
  const [range, setRange] = React.useState(30);
  const [stats, setStats] = React.useState<WaterStats>();
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    api.get<WaterOverview>("/water").then(setOverview, () => setFailed(true));
  }, []);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api.get<WaterStats>(`/water/stats?range=${range}`).then((s) => !cancelled && (setStats(s), setError(false)), () => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [enabled, range, version]);

  if (failed && !overview) return <SectionError title={tr("Water")} />;
  if (overview && !overview.settings) {
    return <SectionNote title={tr("Water")} action={<Button asChild><Link href="/?tab=water">{tr("Track your water")}</Link></Button>}>{tr("Set up water on Today, and what you drink shows here.")}</SectionNote>;
  }
  if (overview && !enabled) return <WaterOff />;

  const target = stats ? ([...stats.days].reverse().find((d) => d.targetMl !== null)?.targetMl ?? null) : null;
  const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300"><Droplet className="h-4 w-4" aria-hidden /></span>
          <div>
            <h2 className="text-[22px] font-semibold">{tr("Water")}</h2>
            <p className="text-sm text-muted-foreground">{target ? range > 90 ? tr("Litres drunk each week (daily average) against your {target} target", { target: litres(target) }) : tr("Litres drunk each day against your {target} target", { target: litres(target) }) : tr("Litres drunk each day")}</p>
          </div>
        </div>
        <div role="radiogroup" aria-label={tr("Water range")} className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 text-sm">
          {RANGE_OPTIONS.map((r) => (
            <button key={r.days} type="button" role="radio" aria-checked={range === r.days} onClick={() => setRange(r.days)}
              className={cn("min-h-9 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", range === r.days ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {tr(r.label)}
            </button>
          ))}
        </div>
      </div>

      {error && !stats ? (
        <p role="alert" className="py-6 text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load water analytics. Check your connection and refresh.")}</p>
      ) : !stats ? (
        <div aria-busy="true" className="mt-5 flex flex-col gap-4">
          <span className="sr-only" role="status">{tr("Loading water analytics…")}</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /></div>
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat highlight label={tr("Average per day")} value={stats.averageMl !== null ? litres(stats.averageMl) : "–"} caption={describeAverage(stats, target)} />
            <Stat label={tr("Goal met")} value={stats.countedDays ? tr("{done} of {total} days", { done: stats.goalMet, total: stats.countedDays }) : "–"} caption={stats.countedDays ? tr("Today not counted yet") : tr("Shows once a full day is logged")} />
            <Stat label={tr("Best day")} value={stats.bestDay ? litres(stats.bestDay.totalMl) : "–"} caption={stats.bestDay ? formatShortDate(stats.bestDay.date) : tr("Nothing logged in this range")} />
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground" aria-hidden>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-500" />{tr("Goal met")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sky-500/45" />{tr("Under goal")}</span>
            {target !== null && <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-foreground" />{tr("Target {goal}", { goal: litres(target) })}</span>}
            {stats.averageMl !== null && <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-primary dark:border-success" />{tr("Average {value}", { value: litres(stats.averageMl) })}</span>}
          </div>
          <DailyChart stats={stats} />

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <MiniBars
              title={tr("When you drink")}
              caption={timeCaption(stats.byTwoHours)}
              labels={stats.byTwoHours.map((_, i) => (i % 2 === 0 ? formatHourTick(i * 2) : ""))}
              names={stats.byTwoHours.map((_, i) => tr("{from} to {to}", { from: to12h(`${String(i * 2).padStart(2, "0")}:00`), to: to12h(`${String((i * 2 + 2) % 24).padStart(2, "0")}:00`) }))}
              values={stats.byTwoHours}
            />
            <MiniBars
              title={tr("By weekday")}
              caption={weekdayCaption(stats.byWeekday)}
              labels={weekdayOrder.map((i) => weekdayNarrow(i))}
              names={weekdayOrder.map((i) => weekdayName(i))}
              values={weekdayOrder.map((i) => stats.byWeekday[i] ?? null)}
              target={target}
            />
            <div className="rounded-2xl border p-4">
              <p className="text-sm font-semibold">{tr("Habits")}</p>
              <dl className="mt-3 grid grid-cols-2 gap-y-3 text-sm">
                <div><dt className="text-muted-foreground">{tr("Drinks per day")}</dt><dd className="font-display text-xl font-bold">{stats.drinksPerDay ?? "–"}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Usual drink")}</dt><dd className="font-display text-xl font-bold">{stats.usualDrinkMl !== null ? tr("{ml} ml", { ml: stats.usualDrinkMl }) : "–"}</dd></div>
                <div><dt className="text-muted-foreground">{tr("First drink")}</dt><dd className="font-display text-xl font-bold">{stats.firstDrink ? to12h(stats.firstDrink) : "–"}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Last drink")}</dt><dd className="font-display text-xl font-bold">{stats.lastDrink ? to12h(stats.lastDrink) : "–"}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Current streak")}</dt><dd className="font-display text-xl font-bold">{trn(stats.streak, "{n} day", "{n} days")}</dd></div>
                <div><dt className="text-muted-foreground">{tr("Total this month")}</dt><dd className="font-display text-xl font-bold">{tr("{litres} L", { litres: (stats.monthTotalMl / 1000).toFixed(1) })}</dd></div>
              </dl>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
