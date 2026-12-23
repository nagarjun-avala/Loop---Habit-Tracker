"use client";

import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { HabitBadge } from "@/components/habits/habit-badge";
import { MoodIcon } from "@/components/mood/mood-face";
import { PlusTag } from "@/components/ui/plus-tag";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatShortDate } from "@/lib/calendar";
import { formatWeekdayShort } from "@/lib/format";
import { useHabits } from "@/lib/habits-context";
import { MIN_SIDE_DAYS, MOOD_LEVELS, moodName, moodNumber, tagLabel, type HabitMood, type MoodStats } from "@/lib/mood";
import { hm } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { PlusNote } from "./plus-note";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year", advanced: true },
] as const;
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Habits still waiting for enough days that are listed by name with their progress. */
const WAITING_SHOWN = 4;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** Where a mood sits on the scale from Awful (0%) to Great (100%). */
const place = (mood: number) => ((mood - 1) / 4) * 100;
/** "1.2", from the two averages as they are shown, so the sum always adds up on screen. */
const gapOf = (a: number, b: number) => Math.round(a * 10) / 10 - Math.round(b * 10) / 10;

interface Point {
  date: string;
  mood: number | null;
}

/** One point per day; the year shows one per week (the average logged day that week), from the first week with a mood. */
function pointsFor(stats: MoodStats): Point[] {
  if (stats.rangeDays <= 90) return stats.days;
  const points: Point[] = [];
  for (let end = stats.days.length; end > 0; end -= 7) {
    const week = stats.days.slice(Math.max(0, end - 7), end);
    const moods = week.map((d) => d.mood).filter((m): m is number => m !== null);
    points.unshift({ date: week[0]!.date, mood: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null });
  }
  const first = points.findIndex((p) => p.mood !== null);
  return first > 0 ? points.slice(Math.min(first, points.length - 8)) : points;
}

/** The mood line, with the range average dashed across it. It breaks over days with nothing logged. */
function MoodChart({ stats }: { stats: MoodStats }) {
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

  const pts = pointsFor(stats);
  const weekly = stats.rangeDays > 90;
  const W = width, H = W < 600 ? 190 : 220, top = 12, left = 50, right = 12, bottom = 28;
  const last = pts.length - 1;
  const x = (i: number) => left + 10 + (last === 0 ? 0 : (i * (W - left - right - 10)) / last);
  const y = (v: number) => top + (H - top - bottom) * (1 - (v - 1) / 4);

  let path = "";
  pts.forEach((p, i) => {
    if (p.mood !== null) path += `${i > 0 && pts[i - 1]!.mood !== null ? "L" : "M"}${x(i).toFixed(1)},${y(p.mood).toFixed(1)} `;
  });
  const radius = pts.length <= 31 ? 4 : W >= 600 ? 3 : 2;
  const every = pts.length <= 7 ? 1 : Math.max(1, Math.ceil(pts.length / (W < 600 ? 3 : 6)));

  return (
    <div ref={ref} className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label={`Mood each ${weekly ? "week" : "day"}${stats.average !== null ? `, averaging ${moodNumber(stats.average)} out of 5` : ""}`}>
        {MOOD_LEVELS.map((name, i) => (
          <g key={name}>
            <line x1={left} x2={W - right} y1={y(i + 1)} y2={y(i + 1)} className="stroke-border" strokeWidth="1" />
            <text x={left - 10} y={y(i + 1) + 4} textAnchor="end" fontSize="11" className="fill-muted-foreground">{name}</text>
          </g>
        ))}
        {stats.average !== null && (
          <line x1={left} x2={W - right} y1={y(stats.average)} y2={y(stats.average)} strokeDasharray="5 4" strokeWidth="1.5" strokeOpacity={0.7} className="stroke-foreground" />
        )}
        <path d={path} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.55} className="stroke-rose-600 dark:stroke-rose-400" />
        {pts.map((p, i) =>
          p.mood === null ? null : (
            <g key={p.date}>
              <circle cx={x(i)} cy={y(p.mood)} r={radius} strokeWidth={radius > 2 ? 1.5 : 0} className="fill-rose-600 stroke-card dark:fill-rose-400" />
              {/* a bigger, invisible target for the tooltip */}
              <circle cx={x(i)} cy={y(p.mood)} r={10} fill="transparent">
                <title>{`${weekly ? `Week of ${formatShortDate(p.date)}` : formatShortDate(p.date)}: ${moodName(p.mood)} (${moodNumber(p.mood)})`}</title>
              </circle>
            </g>
          )
        )}
        {pts.map((p, i) =>
          (last - i) % every === 0 ? (
            <text key={p.date} x={x(i)} y={H - 6} textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"} fontSize="11" className="fill-muted-foreground">
              {i === last && !weekly ? "Today" : pts.length <= 7 ? formatWeekdayShort(p.date) : formatShortDate(p.date).replace(/^\w+ /, "")}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

function Stat({ label, value, caption, highlight }: { label: string; value: React.ReactNode; caption: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-rose-50 dark:bg-rose-950/50" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

function Panel({ title, caption, tag, children }: { title: string; caption: string; tag?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">{title}{tag}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">{caption}</p>
      {children}
    </div>
  );
}

/** What the two sides are called: a habit to break is clean or slipped, not done or missed. */
const sides = (h: HabitMood) =>
  h.kind === "break" ? `${plural(h.withDays, "clean day")}, ${h.withoutDays} with a slip` : `${plural(h.withDays, "day")} done, ${h.withoutDays} missed`;
const progress = (h: HabitMood) => {
  const [a, b] = [Math.min(h.withDays, MIN_SIDE_DAYS), Math.min(h.withoutDays, MIN_SIDE_DAYS)];
  return h.kind === "break" ? `${a} of ${MIN_SIDE_DAYS} clean days, ${b} of ${MIN_SIDE_DAYS} with a slip` : `${a} of ${MIN_SIDE_DAYS} days done, ${b} of ${MIN_SIDE_DAYS} missed`;
};

/** One habit with a clear link: its two averages as dots on the mood scale. */
function LinkRow({ habit: h }: { habit: HabitMood }) {
  const a = h.withAverage!, b = h.withoutAverage!;
  const gap = gapOf(a, b);
  const said = h.kind === "break"
    ? `${moodNumber(a)} on clean days, ${moodNumber(b)} on days with a slip`
    : `${moodNumber(a)} on days done, ${moodNumber(b)} on days missed`;
  return (
    <li className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 gap-y-2.5 border-t py-3 md:grid-cols-[1.75rem_13rem_1fr_3.5rem]">
      <HabitBadge name={h.name} icon={h.icon} color={h.color} size="sm" breaking={h.kind === "break"} />
      <div className="min-w-0">
        <Link href={`/habits/${h.id}`} className="block truncate text-[15px] font-medium hover:underline">{h.name}</Link>
        <p className="text-[13px] text-muted-foreground">{sides(h)}</p>
      </div>
      <b className="text-right font-display text-lg md:order-last" aria-hidden>{gap > 0 ? "+" : "−"}{moodNumber(Math.abs(gap))}</b>
      <div role="img" aria-label={`Average mood ${said}`} title={`Average mood ${said}`} className="relative col-span-3 mx-[7px] h-4 md:col-span-1">
        <span className="absolute inset-x-0 top-[7px] h-0.5 rounded-full bg-track" />
        <span className="absolute top-1.5 h-1 bg-rose-600/35 dark:bg-rose-400/35" style={{ left: `${Math.min(place(a), place(b))}%`, width: `${Math.abs(place(a) - place(b))}%` }} />
        <span className="absolute top-px h-3.5 w-3.5 -translate-x-1/2 rounded-full border-[3px] border-stone-400 bg-card dark:border-stone-500" style={{ left: `${place(b)}%` }} />
        <span className="absolute top-px h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-rose-600 dark:bg-rose-400" style={{ left: `${place(a)}%` }} />
      </div>
    </li>
  );
}

function HabitsAndMood({ habits }: { habits: HabitMood[] }) {
  const of = (r: HabitMood["result"]) => habits.filter((h) => h.result === r);
  const clear = of("clear"), unclear = of("unclear");
  // the ones closest to being ready first
  const ready = (h: HabitMood) => Math.min(h.withDays, MIN_SIDE_DAYS) + Math.min(h.withoutDays, MIN_SIDE_DAYS);
  const waiting = of("waiting").sort((a, b) => ready(b) - ready(a));
  const early = !clear.length && !unclear.length;
  const more = waiting.length - WAITING_SHOWN;
  return (
    <section aria-label="Habits and mood" className="mt-6 rounded-2xl border p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="text-base font-semibold">Habits and mood</h3>
        {clear.length > 0 && (
          <p className="flex gap-4 text-[13px] text-muted-foreground" aria-hidden>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-rose-600 dark:bg-rose-400" />Days done</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-[3px] border-stone-400 dark:border-stone-500" />Days missed</span>
          </p>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {early
          ? `Loop compares days you did each habit with days you didn’t. It needs at least ${MIN_SIDE_DAYS} of each with a mood logged.`
          : "Your average mood on days you did a habit and days you didn’t. Always the last 90 days, so there is enough to go on."}
      </p>

      {clear.length > 0 && (
        <>
          <div aria-hidden className="mt-3 hidden grid-cols-[1.75rem_13rem_1fr_3.5rem] gap-x-3 pb-1.5 text-xs text-muted-foreground md:grid">
            <span className="relative col-start-3 mx-[7px] h-4">
              {MOOD_LEVELS.map((name, i) => <span key={name} className="absolute -translate-x-1/2" style={{ left: `${i * 25}%` }}>{name}</span>)}
            </span>
          </div>
          <ul className="mt-2 md:mt-0" aria-label="Habits linked with your mood">
            {clear.map((h) => <LinkRow key={h.id} habit={h} />)}
          </ul>
        </>
      )}
      {unclear.length > 0 && (
        <p className="mt-2 border-t pt-3 text-sm text-muted-foreground">No clear link: {unclear.map((h) => h.name).join(", ")}.</p>
      )}
      {waiting.length > 0 && (
        <div className={early ? "mt-3" : "mt-3 border-t pt-3"}>
          {!early && <p className="mb-2 text-sm font-medium">Not enough days yet</p>}
          <ul className="flex flex-col gap-2.5" aria-label="Habits waiting for more days">
            {waiting.slice(0, WAITING_SHOWN).map((h) => (
              <li key={h.id} className="grid grid-cols-[1.75rem_1fr] items-center gap-x-3 text-sm md:grid-cols-[1.75rem_13rem_1fr]">
                <HabitBadge name={h.name} icon={h.icon} color={h.color} size="sm" breaking={h.kind === "break"} />
                <span className="truncate text-[15px]">{h.name}</span>
                <span className="col-start-2 text-muted-foreground md:col-start-3">{progress(h)}</span>
              </li>
            ))}
          </ul>
          {more > 0 && <p className="mt-2.5 text-[13px] text-muted-foreground">{more === 1 ? "1 more habit is waiting too." : `${more} more habits are waiting too.`}</p>}
        </div>
      )}
      {clear.length > 0 && (
        <p className="mt-3 text-[13px] text-muted-foreground">These go together, but one may not cause the other. A good day can also make a habit easier.</p>
      )}
    </section>
  );
}

function SleepAndMood({ stats }: { stats: MoodStats }) {
  const s = stats.sleep;
  if (!stats.pro) {
    return (
      <Panel title="Sleep and mood" tag={<PlusTag className="ml-1.5" />} caption="Whether you feel better after a full night. Comes with Loop Plus.">
        <Link href="/settings#plan" className="mt-3 inline-block text-sm font-semibold underline underline-offset-2">See plans</Link>
      </Panel>
    );
  }
  if (!s) return <Panel title="Sleep and mood" caption="Log your sleep and a mood on the same days to compare them." />;
  const goal = hm(s.goalMinutes);
  if (s.result === "waiting" || s.withAverage === null || s.withoutAverage === null) {
    const [a, b] = [Math.min(s.withDays, MIN_SIDE_DAYS), Math.min(s.withoutDays, MIN_SIDE_DAYS)];
    return <Panel title="Sleep and mood" caption={`Not enough days yet: ${a} of ${MIN_SIDE_DAYS} with ${goal} or more of sleep, ${b} of ${MIN_SIDE_DAYS} with less.`} />;
  }
  const gap = gapOf(s.withAverage, s.withoutAverage);
  const caption = s.result === "unclear"
    ? "Last 90 days. No clear link."
    : gap > 0
      ? `Last 90 days. Your mood is ${moodNumber(gap)} higher after ${goal} or more.`
      : `Last 90 days. Your mood is ${moodNumber(-gap)} lower after ${goal} or more.`;
  const rows = [
    { label: `${goal} or more`, days: s.withDays, mood: s.withAverage, full: true },
    { label: `Less than ${goal}`, days: s.withoutDays, mood: s.withoutAverage, full: false },
  ];
  return (
    <Panel title="Sleep and mood" caption={caption}>
      <ul className="mt-3.5 flex flex-col gap-3.5" aria-label="Mood by hours slept">
        {rows.map((r) => (
          <li key={r.label}>
            <p className="flex items-baseline justify-between gap-2 text-sm">
              <span>{r.label} <span className="text-[13px] text-muted-foreground">{plural(r.days, "day")}</span></span>
              <b className="font-semibold">{moodNumber(r.mood)}</b>
            </p>
            <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-track">
              <div className={cn("h-full rounded-full", r.full ? "bg-rose-600 dark:bg-rose-400" : "bg-rose-600/50 dark:bg-rose-400/50")} style={{ width: `${place(r.mood)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function About({ stats }: { stats: MoodStats }) {
  const known = stats.tags.flatMap((t) => { const label = tagLabel(t.tag); return label ? [{ ...t, label }] : []; });
  // the best and the worst say more than the middle
  const shown = known.length > 6 ? [...known.slice(0, 3), ...known.slice(-3)] : known;
  return (
    <Panel title="What it’s about" caption={shown.length ? "Last 90 days. Your average mood when you picked it." : "Add what a mood is about to see how each one goes. Shows after 3 times."}>
      {shown.length > 0 && (
        <ul className="mt-2" aria-label="Average mood by what it’s about">
          {shown.map((t) => (
            <li key={t.tag} className="flex items-baseline justify-between gap-2 py-1.5 text-sm">
              <span>{t.label} <span className="text-[13px] text-muted-foreground">{plural(t.times, "time")}</span></span>
              <b className="font-semibold">{moodNumber(t.average)}</b>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** The best and worst weekday, or null when they're too close to call. */
function weekdayEnds(by: MoodStats["byWeekday"]) {
  const ranked = (by ?? []).map((mood, day) => ({ day, mood })).filter((d): d is { day: number; mood: number } => d.mood !== null).sort((a, b) => b.mood - a.mood);
  const best = ranked[0], worst = ranked.at(-1);
  return best && worst && gapOf(best.mood, worst.mood) >= 0.2 ? { best, worst } : null;
}

function Weekdays({ stats, weekStartsOn }: { stats: MoodStats; weekStartsOn: number }) {
  const by = stats.byWeekday;
  if (!by) return <Panel title="By weekday" caption="Shows after four weeks of logging." />;
  const order = Array.from({ length: 7 }, (_, i) => (weekStartsOn + i) % 7);
  const ends = weekdayEnds(by);
  return (
    <Panel title="By weekday" caption={ends ? `Last 90 days. ${WEEKDAY_NAMES[ends.best.day]}s are highest.` : "Last 90 days. About the same every day of the week."}>
      <ol className="mt-3 flex h-28 items-end gap-1.5" aria-label="Mood by weekday">
        {order.map((d) => {
          const v = by[d] ?? null;
          const label = `${WEEKDAY_NAMES[d]}: ${v === null ? "no data" : `${moodName(v)} (${moodNumber(v)})`}`;
          return (
            <li key={d} aria-label={label} title={label} className="flex h-full flex-1 items-end">
              <div className={cn("w-full rounded-md", ends?.best.day === d ? "bg-rose-600 dark:bg-rose-400" : "bg-rose-600/45 dark:bg-rose-400/45")} style={{ height: `${v === null ? 0 : Math.max(place(v), 2)}%` }} />
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="mt-1.5 flex gap-1.5 text-[11px] text-muted-foreground">{order.map((d) => <span key={d} className="flex-1 text-center">{WEEKDAYS[d]}</span>)}</div>
    </Panel>
  );
}

function averageCaption(s: MoodStats) {
  if (s.average === null) return "Log a mood to see it";
  if (s.previousAverage === null) return s.loggedDays === 1 ? "Over 1 logged day" : `Over ${s.loggedDays} logged days`;
  const d = gapOf(s.average, s.previousAverage);
  const before = s.rangeDays === 365 ? "the year before" : `the ${s.rangeDays} days before`;
  if (Math.abs(d) < 0.1) return `About the same as ${before}`;
  return d > 0 ? `Up ${moodNumber(d)} on ${before}` : `Down ${moodNumber(-d)} on ${before}`;
}

function weekdayStat(s: MoodStats): { value: string; caption: string } {
  if (!s.byWeekday) return { value: "–", caption: "Shows after four weeks of logging" };
  const ends = weekdayEnds(s.byWeekday);
  if (!ends) return { value: "–", caption: "About the same every day of the week" };
  return { value: WEEKDAY_NAMES[ends.best.day]!, caption: `${moodNumber(ends.best.mood)} over 90 days. ${WEEKDAY_NAMES[ends.worst.day]} is lowest at ${moodNumber(ends.worst.mood)}` };
}

/** The Mood card on the Analytics page. Hidden until a mood has been logged. */
export function MoodAnalytics() {
  const { version } = useHabits();
  const { user } = useAuth();
  const [range, setRange] = React.useState(30);
  const [plusNote, setPlusNote] = React.useState(false);
  const [stats, setStats] = React.useState<MoodStats>();
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    api.get<MoodStats>(`/mood/stats?range=${range}`).then((s) => !cancelled && (setStats(s), setFailed(false)), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [range, version]);

  if ((failed && !stats) || stats?.possibleDays === 0) return null;
  // a Free account sees the year with a Plus tag; picking it explains Plus instead of switching
  const locked = stats ? !stats.pro : false;
  const weekday = stats && weekdayStat(stats);

  return (
    <Card role="region" aria-labelledby="mood-analytics-title" className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MoodIcon />
          <div>
            <h2 id="mood-analytics-title" className="text-[22px] font-semibold">Mood</h2>
            <p className="text-sm text-muted-foreground">{range > 90 ? "How you felt each week, on average" : "How you felt each day, averaged when you logged more than once"}</p>
          </div>
        </div>
        <div role="radiogroup" aria-label="Mood range" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 text-sm">
          {RANGES.map((r) => (
            <button key={r.days} type="button" role="radio" aria-checked={range === r.days} onClick={() => ("advanced" in r && locked ? setPlusNote(true) : (setPlusNote(false), setRange(r.days)))}
              className={cn("min-h-9 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", range === r.days ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {r.label}
              {"advanced" in r && locked && <PlusTag className="ml-1 align-[1px]" />}
            </button>
          ))}
        </div>
      </div>
      {plusNote && <PlusNote floating onClose={() => setPlusNote(false)}>A year of moods comes with Loop Plus. See how you felt across the seasons.</PlusNote>}

      {!stats || !weekday ? (
        <div aria-busy="true" className="mt-5 flex flex-col gap-4">
          <span className="sr-only" role="status">Loading mood analytics…</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /></div>
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat highlight label="Average mood" caption={averageCaption(stats)}
              value={stats.average === null ? "–" : <>{moodNumber(stats.average)} <span className="text-lg font-semibold">{moodName(stats.average)}</span></>} />
            <Stat label="Days logged" value={`${stats.loggedDays} of ${stats.possibleDays}`} caption={stats.possibleDays < stats.rangeDays ? "Since your first mood" : "Days with nothing logged are left out"} />
            <Stat label="Best weekday" value={weekday.value} caption={weekday.caption} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="text-sm font-semibold">{stats.rangeDays > 90 ? "Mood each week" : "Mood each day"}</h3>
            {stats.average !== null && (
              <span aria-hidden className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><span className="w-5 border-t-2 border-dashed border-foreground" />Average {moodNumber(stats.average)}</span>
            )}
          </div>
          {stats.loggedDays === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No moods logged in this range.</p> : <MoodChart stats={stats} />}

          {stats.habits.length > 0 && <HabitsAndMood habits={stats.habits} />}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <SleepAndMood stats={stats} />
            <About stats={stats} />
            <Weekdays stats={stats} weekStartsOn={user?.weekStartsOn ?? 1} />
          </div>
        </>
      )}
    </Card>
  );
}
