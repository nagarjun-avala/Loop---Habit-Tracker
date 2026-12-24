"use client";

import { formatDayMonth, formatHour, formatWeekdayShort, weekdayName, weekdayNarrow } from "@/lib/format";
import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionError, SectionNote } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { SleepIcon } from "@/components/sleep/sleep-card";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { hm, hmSpaced, to12h, type SleepStats } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { PlusTag } from "@/components/ui/plus-tag";
import { PlusNote } from "./plus-note";
import { tr, trn, trSpan } from "@/lib/i18n";
import { RANGE_OPTIONS } from "./ranges";

interface Bar {
  key: string;
  label: string;
  tick: string;
  night: number;
  nap: number;
  logged: boolean;
}

/** One bar per day; the year view shows one bar per week (the average logged day that week). Days before the first sleep logged are left off. */
function barsFor(stats: SleepStats): Bar[] {
  const days = stats.days;
  const last = days.length - 1;
  let bars: Bar[];
  const weekly = stats.rangeDays > 90;
  if (!weekly) {
    bars = days.map((d) => ({ key: d.date, label: formatShortDate(d.date), tick: "", night: d.nightMinutes, nap: d.napMinutes, logged: d.logged }));
  } else {
    bars = [];
    for (let end = last; end >= 0; end -= 7) {
      const week = days.slice(Math.max(0, end - 6), end + 1).filter((d) => d.logged);
      const first = days[Math.max(0, end - 6)]!;
      const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
      bars.unshift({ key: first.date, label: tr("Week of {date}", { date: formatShortDate(first.date) }), tick: "", night: avg(week.map((d) => d.nightMinutes)), nap: avg(week.map((d) => d.napMinutes)), logged: week.length > 0 });
    }
  }
  const firstLogged = bars.findIndex((b) => b.logged);
  if (firstLogged > 0) bars = bars.slice(Math.min(firstLogged, Math.max(0, bars.length - 7)));

  const n = bars.length;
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

function DailyChart({ stats }: { stats: SleepStats }) {
  const bars = barsFor(stats);
  const W = 900, H = 230, top = 12, left = 40, bottom = 26;
  const max = Math.max(10 * 60, ...bars.map((b) => b.night + b.nap), stats.goalMinutes) * 1.05;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const bw = (W - left) / bars.length;
  const gap = Math.min(6, bw * 0.25);
  const ticks = [0, 2, 4, 6, 8, 10, 12].map((h) => h * 60).filter((t) => t <= max);
  const goal = stats.goalMinutes;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={stats.rangeDays > 90 ? tr("Sleep per week") : tr("Sleep per day")}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="1" />
          <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">{tr("{hours} h", { hours: v / 60 })}</text>
        </g>
      ))}
      {bars.map((b, i) => {
        if (!b.logged || b.night + b.nap === 0) return null;
        const x = left + i * bw + gap / 2;
        const w = Math.max(1, bw - gap);
        const met = b.night + b.nap >= goal;
        const title = `${b.label}: ${b.nap ? tr("{total} ({nap} of naps)", { total: hm(b.night + b.nap), nap: hm(b.nap) }) : hm(b.night)}`;
        return (
          <g key={b.key}>
            {b.night > 0 && (
              <rect x={x} y={y(b.night)} width={w} height={y(0) - y(b.night)} rx={Math.min(4, bw / 4)} className={met ? "fill-indigo-500 dark:fill-indigo-400" : "fill-indigo-500/45 dark:fill-indigo-400/45"}>
                <title>{title}</title>
              </rect>
            )}
            {b.nap > 0 && (
              <rect x={x} y={y(b.night + b.nap)} width={w} height={Math.max(1, y(b.night) - y(b.night + b.nap) - (b.night ? 2 : 0))} rx={Math.min(3, bw / 4)} className="fill-amber-400 dark:fill-amber-500">
                <title>{title}</title>
              </rect>
            )}
          </g>
        );
      })}
      <line x1={left} x2={W} y1={y(goal)} y2={y(goal)} strokeDasharray="5 4" strokeWidth="1.5" className="stroke-foreground" />
      {stats.averageMinutes !== null && <line x1={left} x2={W} y1={y(stats.averageMinutes)} y2={y(stats.averageMinutes)} strokeWidth="1.5" className="stroke-primary dark:stroke-success" />}
      {bars.map((b, i) => b.tick && <text key={`t${b.key}`} x={left + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" className="fill-muted-foreground">{b.tick}</text>)}
    </svg>
  );
}

function Stat({ label, value, caption, highlight }: { label: string; value: string; caption: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-indigo-50 dark:bg-indigo-950/50" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

/** Each night's sleep as a bar from bedtime to wake time, 9 PM on the left to 9 AM on the right. */
function BedWake({ stats }: { stats: SleepStats }) {
  const from = -3 * 60, span = 12 * 60; // 9 PM the evening before to 9 AM
  const pct = (m: number) => Math.min(100, Math.max(0, ((m - from) / span) * 100));
  const labels: [string, number][] = [[formatHour(21), 0], [formatHour(0), 25], [formatHour(3), 50], [formatHour(6), 75], [formatHour(9), 100]];
  const weekendLater = (() => {
    const we = stats.nights.filter((n) => [0, 6].includes(new Date(`${n.date}T00:00:00`).getDay())).map((n) => n.from);
    const wk = stats.nights.filter((n) => ![0, 6].includes(new Date(`${n.date}T00:00:00`).getDay())).map((n) => n.from);
    if (!we.length || !wk.length) return null;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.round(avg(we) - avg(wk));
  })();
  const later = weekendLater !== null && Math.abs(weekendLater) >= 30 ? hmSpaced(Math.abs(weekendLater)) : null;
  const nights = trn(stats.nights.length, "Last {n} night logged as a range.", "Last {n} nights logged as a range.");
  const caption = !stats.nights.length
    ? tr("Log nights as a time range to see when you sleep.")
    : later
      ? `${nights} ${weekendLater! > 0 ? tr("Weekends start about {time} later.", { time: later }) : tr("Weekends start about {time} earlier.", { time: later })}`
      : nights;
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">{tr("Bed and wake times")}</p>
      <div aria-hidden className="relative mt-3 h-4 text-[11px] text-muted-foreground">
        {labels.map(([t, l]) => <span key={t} className="absolute whitespace-nowrap" style={{ left: `${l}%`, transform: `translateX(-${l}%)` }}>{t}</span>)}
      </div>
      <ol className="mt-1 flex flex-col gap-1.5" aria-label={tr("Bed and wake times")}>
        {stats.nights.map((n) => (
          <li key={`${n.date}-${n.from}`} className="relative h-2" aria-label={tr("{date}: {from} to {to}", { date: formatShortDate(n.date), from: to12h(clock(n.from)), to: to12h(clock(n.to)) })}>
            <span className="absolute h-2 rounded-full bg-indigo-500/80 dark:bg-indigo-400/80" style={{ left: `${pct(n.from)}%`, width: `${Math.max(1, pct(n.to) - pct(n.from))}%` }} />
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[13px] text-muted-foreground">{caption}</p>
    </div>
  );
}

const clock = (m: number) => {
  const v = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
};

function Weekdays({ stats }: { stats: SleepStats }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const values = order.map((i) => stats.byWeekday[i] ?? null);
  const max = Math.max(1, ...values.map((v) => v ?? 0), stats.goalMinutes) * 1.1;
  const d = stats.weekdayAverage !== null && stats.weekendAverage !== null ? stats.weekendAverage - stats.weekdayAverage : null;
  const caption = d === null ? tr("Shows once you’ve logged a full week.") : Math.abs(d) < 15 ? tr("About the same every day of the week.") : d > 0 ? tr("Weekends run {time} longer than weekdays.", { time: hmSpaced(Math.abs(d)) }) : tr("Weekends run {time} shorter than weekdays.", { time: hmSpaced(Math.abs(d)) });
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">{tr("By weekday")}</p>
      <ol className="relative mt-3 flex h-28 items-end gap-1.5" aria-label={tr("By weekday")}>
        <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-foreground/40" style={{ bottom: `${(stats.goalMinutes / max) * 100}%` }} />
        {values.map((v, i) => (
          <li key={i} aria-label={`${weekdayName(order[i]!)}: ${v === null ? tr("no data") : hm(v)}`} className="flex h-full flex-1 items-end">
            <div className={cn("w-full rounded-md", order[i] === 0 || order[i] === 6 ? "bg-indigo-500 dark:bg-indigo-400" : "bg-indigo-500/55 dark:bg-indigo-400/55")} style={{ height: `${((v ?? 0) / max) * 100}%` }} />
          </li>
        ))}
      </ol>
      <div aria-hidden className="mt-1.5 flex gap-1.5 text-[11px] text-muted-foreground">{order.map((i, k) => <span key={k} className="flex-1 text-center">{weekdayNarrow(i)}</span>)}</div>
      <p className="mt-2 text-[13px] text-muted-foreground">{caption}</p>
    </div>
  );
}

function Patterns({ stats }: { stats: SleepStats }) {
  const item = (label: string, value: string, note?: string) => (
    <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-display text-xl font-bold">{value}</dd>{note && <dd className="text-xs text-muted-foreground">{note}</dd>}</div>
  );
  const items = [
    item(tr("Naps"), trn(stats.napDays, "{n} day", "{n} days")),
    item(tr("Usual nap"), stats.usualNapMinutes !== null ? hm(stats.usualNapMinutes) : "–"),
    item(tr("Longest night"), stats.longestNight ? hm(stats.longestNight.minutes) : "–", stats.longestNight ? formatShortDate(stats.longestNight.date) : undefined),
    item(tr("Shortest night"), stats.shortestNight ? hm(stats.shortestNight.minutes) : "–", stats.shortestNight ? formatShortDate(stats.shortestNight.date) : undefined),
  ];
  // the fuller figures: present only when the account has them
  if (stats.debt7 !== null) items.push(item(tr("Sleep debt, 7 days"), stats.debt7 ? hm(stats.debt7) : tr("None"), stats.debt14 !== null ? tr("{time} over 14 days", { time: hm(stats.debt14) }) : undefined));
  if (stats.bedtimeSpread !== null) items.push(item(tr("Bedtime varies"), `±${hm(stats.bedtimeSpread)}`, tr("on a typical night")));
  if (stats.habitsAfterFull !== null && stats.habitsAfterShort !== null) items.push(item(tr("Habits after {time}+", { time: hm(stats.goalMinutes) }), `${stats.habitsAfterFull}%`, tr("vs {percent}% after less", { percent: stats.habitsAfterShort })));
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">{tr("Patterns")}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">{items}</dl>
    </div>
  );
}

function describeAverage(s: SleepStats) {
  if (s.averageMinutes === null) return tr("Log a sleep to see it");
  const base = trn(s.loggedDays, "Over {n} logged day, naps included", "Over {n} logged days, naps included");
  if (s.previousAverageMinutes === null) return base;
  const d = s.averageMinutes - s.previousAverageMinutes;
  const time = hmSpaced(Math.abs(d));
  const change =
    Math.abs(d) < 10
      ? trSpan(s.rangeDays, "About the same as the year before", "About the same as the {days} days before")
      : d > 0
        ? trSpan(s.rangeDays, "Up {amount} on the year before", "Up {amount} on the {days} days before", { amount: time })
        : trSpan(s.rangeDays, "Down {amount} on the year before", "Down {amount} on the {days} days before", { amount: time });
  return `${base}. ${change}`;
}

/** The Sleep tab on the Analytics page. */
export function SleepAnalytics() {
  const { version } = useHabits();
  const [range, setRange] = React.useState(30);
  const [plusNote, setPlusNote] = React.useState(false);
  const [stats, setStats] = React.useState<SleepStats>();
  const [error, setError] = React.useState(false);
  const [hasAny, setHasAny] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    api.get<SleepStats>(`/sleep/stats?range=${range}`).then(
      (s) => {
        if (cancelled) return;
        setStats(s);
        setError(false);
        // only the first answer decides between the figures and the note
        setHasAny((h) => h ?? (s.loggedDays > 0 || s.previousAverageMinutes !== null));
      },
      () => !cancelled && setError(true)
    );
    return () => {
      cancelled = true;
    };
  }, [range, version]);

  if (error && !stats) return <SectionError title={tr("Sleep")} />;
  if (hasAny === false) {
    return <SectionNote title={tr("Sleep")} action={<Button asChild><Link href="/?tab=sleep">{tr("Log sleep")}</Link></Button>}>{tr("Log your sleep on Today, and your nights and naps show here.")}</SectionNote>;
  }
  // a Free account sees the year with a Plus tag; picking it explains Plus instead of switching
  const locked = stats ? !stats.pro : false;

  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SleepIcon />
          <div>
            <h2 className="text-[22px] font-semibold">{tr("Sleep")}</h2>
            <p className="text-sm text-muted-foreground">{stats ? range > 90 ? tr("Hours slept each week (daily average) against your {goal} goal", { goal: hm(stats.goalMinutes) }) : tr("Hours slept each day against your {goal} goal", { goal: hm(stats.goalMinutes) }) : tr("Hours slept each day")}</p>
          </div>
        </div>
        <div role="radiogroup" aria-label={tr("Sleep range")} className={cn("grid gap-1 rounded-xl bg-muted p-1 text-sm", "grid-cols-4")}>
          {RANGE_OPTIONS.map((r) => (
            <button key={r.days} type="button" role="radio" aria-checked={range === r.days} onClick={() => ("advanced" in r && locked ? setPlusNote(true) : (setPlusNote(false), setRange(r.days)))}
              className={cn("min-h-9 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", range === r.days ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {tr(r.label)}
              {"advanced" in r && locked && <PlusTag className="ml-1 align-[1px]" />}
            </button>
          ))}
        </div>
      </div>
      {plusNote && <PlusNote floating onClose={() => setPlusNote(false)}>{tr("A year of sleep comes with Loop Plus. See how your sleep moved across the seasons.")}</PlusNote>}

      {!stats ? (
        <div aria-busy="true" className="mt-5 flex flex-col gap-4">
          <span className="sr-only" role="status">{tr("Loading sleep analytics…")}</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /></div>
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat highlight label={tr("Average per day")} value={stats.averageMinutes !== null ? hm(stats.averageMinutes) : "–"} caption={describeAverage(stats)} />
            <Stat label={tr("Goal met")} value={stats.loggedDays ? tr("{done} of {total} days", { done: stats.goalMet, total: stats.loggedDays }) : "–"} caption={stats.loggedDays ? stats.rangeDays - stats.loggedDays > 0 ? trn(stats.rangeDays - stats.loggedDays, "{n} day with nothing logged", "{n} days with nothing logged") : tr("Every day logged") : tr("Nothing logged in this range")} />
            <Stat label={tr("Usual bedtime")} value={stats.bedtime ? to12h(stats.bedtime) : "–"} caption={stats.wakeTime ? tr("Wake up around {time}", { time: to12h(stats.wakeTime) }) : tr("Log nights as a time range to see it")} />
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground" aria-hidden>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-indigo-500 dark:bg-indigo-400" />{tr("Night, goal met")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-indigo-500/45 dark:bg-indigo-400/45" />{tr("Night, under goal")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-400 dark:bg-amber-500" />{tr("Nap")}</span>
            <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-foreground" />{tr("Goal {goal}", { goal: hm(stats.goalMinutes) })}</span>
            {stats.averageMinutes !== null && <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-primary dark:border-success" />{tr("Average {value}", { value: hm(stats.averageMinutes) })}</span>}
          </div>
          <DailyChart stats={stats} />

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <BedWake stats={stats} />
            <Weekdays stats={stats} />
            <Patterns stats={stats} />
          </div>
        </>
      )}
    </Card>
  );
}
