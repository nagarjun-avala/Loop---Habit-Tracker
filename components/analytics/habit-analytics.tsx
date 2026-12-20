"use client";

import { formatWeekdayShort } from "@/lib/format";
import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Droplet, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { HabitBadge } from "@/components/habits/habit-badge";
import { HabitAnalyticsSkeleton } from "@/components/skeletons/blocks";
import type { HabitRef, HabitStats } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { formatShortDate } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { PlusTag } from "@/components/ui/plus-tag";
import { PlusNote } from "./plus-note";

export const HABIT_RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year", advanced: true },
] as const;
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const GROUPS = ["Morning", "Afternoon", "Evening", "Anytime"] as const;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const points = (n: number) => plural(Math.abs(n), "pt");
/** "the 30 days before" / "the year before" */
export const spanLabel = (days: number) => (days === 365 ? "year" : `${days} days`);
const amountText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The completion line, with the range average dashed across it. Weekly points beyond 30 days. */
function TrendChart({ stats }: { stats: HabitStats }) {
  // drawn at the card's real width, so the labels stay readable on a phone
  const ref = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(900);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pts = stats.trend.points;
  const W = width,
    H = width < 600 ? 180 : 210,
    top = 12,
    left = 42,
    right = 8,
    bottom = 26;
  const iw = W - left - right,
    ih = H - top - bottom;
  const x = (i: number) => left + (pts.length === 1 ? iw / 2 : (i * iw) / (pts.length - 1));
  const y = (v: number) => top + ih * (1 - v / 100);
  const weekly = stats.trend.unit === "week";

  // the line breaks over days with nothing to count
  const segments: { i: number; v: number }[][] = [];
  let cur: { i: number; v: number }[] = [];
  pts.forEach((p, i) => {
    if (p.percent === null) {
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push({ i, v: p.percent });
  });
  if (cur.length) segments.push(cur);
  const path = (seg: { i: number; v: number }[]) => seg.map((s, k) => `${k ? "L" : "M"}${x(s.i).toFixed(1)},${y(s.v).toFixed(1)}`).join(" ");

  const tickEvery = Math.max(1, Math.ceil(pts.length / (W < 600 ? 3 : 6)));
  const ticks = pts.map((p, i) => ({ p, i })).filter(({ i }) => (pts.length - 1 - i) % tickEvery === 0);
  const last = pts.length - 1;

  return (
    <div ref={ref} className="mt-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Completion each ${weekly ? "week" : "day"}${stats.completion !== null ? `, averaging ${stats.completion}%` : ""}`}
      >
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="1" />
            <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">
              {v}%
            </text>
          </g>
        ))}
        {segments.map((seg, k) => (
          <g key={k}>
            {seg.length > 1 && (
              <path d={`${path(seg)} L${x(seg.at(-1)!.i)},${y(0)} L${x(seg[0]!.i)},${y(0)} Z`} className="fill-primary dark:fill-success" fillOpacity={0.1} />
            )}
            <path d={path(seg)} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="stroke-primary dark:stroke-success" />
          </g>
        ))}
        {stats.completion !== null && (
          <line
            x1={left}
            x2={W - right}
            y1={y(stats.completion)}
            y2={y(stats.completion)}
            strokeDasharray="5 4"
            strokeWidth="1.5"
            strokeOpacity={0.7}
            className="stroke-foreground"
          />
        )}
        {pts.map((p, i) =>
          p.percent === null ? null : (
            <circle
              key={p.date}
              cx={x(i)}
              cy={y(p.percent)}
              r={i === last ? 4.5 : pts.length <= 31 && W >= 600 ? 2.5 : 0}
              strokeWidth="2"
              className="fill-primary stroke-card dark:fill-success"
            >
              <title>{`${weekly ? `Week of ${formatShortDate(p.date)}` : formatShortDate(p.date)}: ${p.percent}%`}</title>
            </circle>
          ),
        )}
        {ticks.map(({ p, i }) => (
          <text
            key={`t${p.date}`}
            x={x(i)}
            y={H - 6}
            textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}
            fontSize="11"
            className="fill-muted-foreground"
          >
            {!weekly && i === last
              ? "Today"
              : pts.length <= 7
                ? formatWeekdayShort(p.date)
                : formatShortDate(p.date).replace(/^\w+ /, "")}
          </text>
        ))}
      </svg>
    </div>
  );
}

function Stat({ label, value, caption, highlight }: { label: string; value: string; caption: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-accent" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

function Panel({
  title,
  caption,
  icon,
  aside,
  children,
  className,
}: {
  title: string;
  caption?: string;
  icon?: React.ReactNode;
  aside?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border p-4", className)}>
      <div className="flex items-center gap-2">
        {icon}
        <p className="text-sm font-semibold">{title}</p>
        {aside && <p className="ml-auto text-[13px] text-muted-foreground">{aside}</p>}
      </div>
      {caption && <p className="mt-1 text-[13px] text-muted-foreground">{caption}</p>}
      {children}
    </div>
  );
}

function Movers({
  title,
  list,
  up,
  range,
  empty,
}: {
  title: string;
  list: (HabitRef & { from: number; to: number })[];
  up: boolean;
  range: number;
  empty: string;
}) {
  const Icon = up ? ArrowUp : ArrowDown;
  const tone = up ? "text-success" : "text-red-700 dark:text-red-400";
  return (
    <Panel title={title} icon={<Icon className={cn("h-4 w-4", tone)} aria-hidden />} aside={`vs the ${spanLabel(range)} before`}>
      {list.length === 0 ? (
        <p className="mt-3 text-[13px] text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2" aria-label={title}>
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-3 border-t py-2.5 text-sm first:border-0">
              <HabitBadge name={m.name} icon={m.icon} color={m.color} size="sm" />
              <Link href={`/habits/${m.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                {m.name}
              </Link>
              <span className="hidden whitespace-nowrap text-[13px] text-muted-foreground sm:inline">
                {m.from}% → {m.to}%
              </span>
              <span
                className={cn("w-16 whitespace-nowrap text-right font-semibold", tone)}
                aria-label={`${up ? "up" : "down"} ${points(m.to - m.from)}, from ${m.from}% to ${m.to}%`}
              >
                {up ? "+" : "−"}
                {points(m.to - m.from)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Bar({ label, value, tone = "habit" }: { label: string; value: number | null; tone?: "habit" | "water" }) {
  return (
    <li className="grid grid-cols-[5.5rem_1fr_2.75rem] items-center gap-2.5 text-[13px]" aria-label={`${label}: ${value === null ? "no data" : `${value}%`}`}>
      <span>{label}</span>
      <span className="h-2.5 overflow-hidden rounded-full bg-track">
        <span
          className={cn("block h-full rounded-full", tone === "water" ? "bg-sky-500 dark:bg-sky-400" : "bg-primary dark:bg-success")}
          style={{ width: `${value ?? 0}%` }}
        />
      </span>
      <b className="text-right font-semibold">{value === null ? "–" : `${value}%`}</b>
    </li>
  );
}

function Weekdays({ stats, weekStartsOn }: { stats: HabitStats; weekStartsOn: number }) {
  const order = Array.from({ length: 7 }, (_, i) => (weekStartsOn + i) % 7);
  const { bestWeekday: best, worstWeekday: worst } = stats;
  const we = [stats.byWeekday[0], stats.byWeekday[6]].filter((v): v is number => v !== null);
  const wk = [1, 2, 3, 4, 5].map((i) => stats.byWeekday[i]).filter((v): v is number => v != null);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const gap = we.length && wk.length ? Math.round(avg(we) - avg(wk)) : null;
  const caption = !best
    ? "Shows once each weekday has come round twice."
    : gap === null || Math.abs(gap) < 5
      ? "About the same every day of the week."
      : `Weekends run ${points(gap)} ${gap < 0 ? "lower" : "higher"} than weekdays.`;
  return (
    <Panel title="By weekday" caption={caption}>
      {best && (
        <>
          <ol className="mt-3 flex h-28 items-end gap-1.5" aria-label="Completion by weekday">
            {order.map((d) => {
              const v = stats.byWeekday[d] ?? null;
              return (
                <li key={d} aria-label={`${WEEKDAY_NAMES[d]}: ${v === null ? "no data" : `${v}%`}`} className="flex h-full flex-1 items-end">
                  <div
                    className={cn(
                      "w-full rounded-md",
                      best?.day === d
                        ? "bg-primary dark:bg-success"
                        : worst?.day === d
                          ? "bg-orange-600/80 dark:bg-orange-500/80"
                          : "bg-primary opacity-40 dark:bg-success",
                    )}
                    style={{ height: `${Math.max(v ?? 0, 2)}%` }}
                  />
                </li>
              );
            })}
          </ol>
          <div aria-hidden className="mt-1.5 flex gap-1.5 text-[11px] text-muted-foreground">
            {order.map((d) => (
              <span key={d} className="flex-1 text-center">
                {WEEKDAYS[d]}
              </span>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

function TimeOfDay({ stats }: { stats: HabitStats }) {
  const shown = GROUPS.filter((g) => stats.byTimeOfDay[g] !== null);
  const ranked = [...shown].sort((a, b) => stats.byTimeOfDay[a]! - stats.byTimeOfDay[b]!);
  const caption =
    shown.length < 2
      ? "Compares your Morning, Afternoon and Evening habits."
      : stats.byTimeOfDay[ranked.at(-1)!]! - stats.byTimeOfDay[ranked[0]!]! < 5
        ? "About the same at every time of day."
        : `${ranked[0]} habits slip most.`;
  return (
    <Panel title="Time of day" caption={caption}>
      <ul className="mt-3 flex flex-col gap-2.5" aria-label="Completion by time of day">
        {shown.map((g) => (
          <Bar key={g} label={g} value={stats.byTimeOfDay[g]} />
        ))}
      </ul>
    </Panel>
  );
}

function WaterLink({ water }: { water: NonNullable<HabitStats["water"]> }) {
  const d = water.metPercent - water.missedPercent;
  const caption =
    Math.abs(d) < 5
      ? "Your habits go about the same whether or not you hit your water goal."
      : `On days you hit your water goal you finish ${points(d)} ${d > 0 ? "more" : "fewer"} habits.`;
  return (
    <Panel
      title="Water and habits"
      caption={caption}
      icon={
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300">
          <Droplet className="h-3.5 w-3.5" aria-hidden />
        </span>
      }
    >
      <ul className="mt-3 flex flex-col gap-2.5" aria-label="Habits on water goal days">
        <Bar label="Goal met" value={water.metPercent} tone="water" />
        <Bar label="Missed" value={water.missedPercent} />
      </ul>
      <p className="mt-2.5 text-xs text-muted-foreground">
        {plural(water.metDays, "day")} met, {water.missedDays} missed
      </p>
    </Panel>
  );
}

function CountHabits({ list }: { list: HabitStats["countHabits"] }) {
  return (
    <Panel title="Count habits" caption="Average amount on days the habit counted, and how often the goal was reached" className="mt-4">
      <ul className="mt-2" aria-label="Count habits">
        {list.map((c) => {
          const unit = c.goalUnit ?? "";
          return (
            <li
              key={c.id}
              className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 gap-y-2 border-t py-3 text-sm first:border-0 sm:grid-cols-[1.75rem_1.3fr_1fr_1.4fr]"
            >
              <HabitBadge name={c.name} icon={c.icon} color={c.color} size="sm" />
              <div className="min-w-0">
                <Link href={`/habits/${c.id}`} className="block truncate font-medium hover:underline">
                  {c.name}
                </Link>
                <p className="text-[13px] text-muted-foreground">
                  Goal {c.goalTarget}
                  {unit && ` ${unit}`}
                </p>
              </div>
              <p>
                <b className="font-display text-lg">{c.averageAmount === null ? "–" : amountText(c.averageAmount)}</b>{" "}
                <span className="text-[13px] text-muted-foreground">{unit ? `${unit} a day` : "a day"}</span>
              </p>
              <div className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto">
                <div className="h-2.5 overflow-hidden rounded-full bg-track">
                  <div
                    className="h-full rounded-full bg-primary dark:bg-success"
                    style={{
                      width: `${c.countedDays ? (c.goalHit / c.countedDays) * 100 : 0}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {c.countedDays ? `Goal hit ${c.goalHit} of ${plural(c.countedDays, "day")}` : "Nothing counted yet"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function completionCaption(s: HabitStats) {
  if (s.completion === null) return "Shows once a full day has passed";
  if (s.delta === null) return `Nothing to compare with the ${spanLabel(s.rangeDays)} before`;
  if (s.delta === 0) return `Same as the ${spanLabel(s.rangeDays)} before`;
  return (
    <>
      <span className={cn("font-semibold", s.delta > 0 ? "text-success" : "text-red-700 dark:text-red-400")}>
        {s.delta > 0 ? "↑" : "↓"} {points(s.delta)}
      </span>{" "}
      on the {spanLabel(s.rangeDays)} before
    </>
  );
}

function skipCaption(s: HabitStats) {
  const parts = [s.skips ? plural(s.skips, "skip") : null, s.pausedDays ? `${plural(s.pausedDays, "paused day")}` : null].filter(Boolean);
  if (!parts.length) return "No skips or breaks in this range";
  const top = s.mostSkipped[0];
  return `${parts.join(", ")}. ${top && s.skips > 1 ? `Most skipped: ${top.name}.` : "Not counted as misses."}`;
}

/** The Habits card on the Analytics page: the chosen range's completion, trend, movers and patterns. */
export function HabitAnalytics({ range, onRange, stats, error }: { range: number; onRange: (days: number) => void; stats?: HabitStats; error: boolean }) {
  const { user } = useAuth();
  const [plusNote, setPlusNote] = React.useState(false);
  const weekStartsOn = user?.weekStartsOn ?? 1;
  const ranges = HABIT_RANGES;
  // a Free account sees the year with a Plus tag; picking it explains Plus instead of switching
  const locked = stats ? !stats.pro : false;

  return (
    <Card role="region" aria-labelledby="habit-analytics-title" className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-primary dark:text-success">
            <TrendingUp className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 id="habit-analytics-title" className="text-[22px] font-semibold">
              Habits
            </h2>
            <p className="text-sm text-muted-foreground">Share of expected habits done each {range > 30 ? "week (daily average)" : "day"}</p>
          </div>
        </div>
        <div
          role="radiogroup"
          aria-label="Habits range"
          className={cn("grid w-full gap-1 rounded-xl bg-muted p-1 text-sm sm:w-auto", "grid-cols-4")}
        >
          {ranges.map((r) => (
            <button
              key={r.days}
              type="button"
              role="radio"
              aria-checked={range === r.days}
              onClick={() => ("advanced" in r && locked ? setPlusNote(true) : (setPlusNote(false), onRange(r.days)))}
              className={cn(
                "min-h-9 whitespace-nowrap rounded-lg px-2 sm:px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                range === r.days ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r.label}
              {"advanced" in r && locked && <PlusTag className="ml-1 align-[1px]" />}
            </button>
          ))}
        </div>
      </div>
      {plusNote && <PlusNote floating onClose={() => setPlusNote(false)}>A year of analytics comes with Loop Plus. See how each habit moved across seasons, and your best and worst months.</PlusNote>}

      {error && !stats ? (
        <p role="alert" className="py-6 text-sm text-red-600 dark:text-red-400">
          Couldn’t load habit analytics. Check your connection and refresh.
        </p>
      ) : !stats ? (
        <div aria-busy="true" className="mt-5">
          <span className="sr-only" role="status">
            Loading habit analytics…
          </span>
          <HabitAnalyticsSkeleton />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat highlight label="Completion" value={stats.completion !== null ? `${stats.completion}%` : "–"} caption={completionCaption(stats)} />
            <Stat
              label="Best weekday"
              value={stats.bestWeekday ? WEEKDAY_NAMES[stats.bestWeekday.day]! : "–"}
              caption={
                stats.bestWeekday && stats.worstWeekday
                  ? `${stats.bestWeekday.percent}% · ${WEEKDAY_NAMES[stats.worstWeekday.day]} is lowest at ${stats.worstWeekday.percent}%`
                  : "Shows once each weekday has come round twice"
              }
            />
            <Stat label="Skipped and paused" value={plural(stats.skips + stats.pausedDays, "day")} caption={skipCaption(stats)} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Completion trend</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground" aria-hidden>
              <span className="flex items-center gap-1.5">
                <span className="w-5 border-t-[3px] border-primary dark:border-success" />
                Each {stats.trend.unit}
              </span>
              {stats.completion !== null && (
                <span className="flex items-center gap-1.5">
                  <span className="w-5 border-t-2 border-dashed border-foreground" />
                  Average {stats.completion}%
                </span>
              )}
            </div>
          </div>
          <TrendChart stats={stats} />

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Movers title="Improving" list={stats.improving} up range={range} empty="No habit has risen 10 points or more yet." />
            <Movers title="Slipping" list={stats.slipping} up={false} range={range} empty="No habit has dropped 10 points or more." />
          </div>

          <div className={cn("mt-4 grid grid-cols-1 gap-4", stats.water ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
            <Weekdays stats={stats} weekStartsOn={weekStartsOn} />
            <TimeOfDay stats={stats} />
            {stats.water && <WaterLink water={stats.water} />}
          </div>

          {stats.countHabits.length > 0 && <CountHabits list={stats.countHabits} />}
        </>
      )}
    </Card>
  );
}
