"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { CategoryBadge } from "@/components/money/category-badge";
import { MoneyIcon } from "@/components/money/money-card";
import { Card } from "@/components/ui/card";
import { PlusTag } from "@/components/ui/plus-tag";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatDayMonth, formatMonthShort, formatRange, formatShortDate, formatWeekdayShort } from "@/lib/format";
import { useHabits } from "@/lib/habits-context";
import { categoryIndex, categoryLabel, formatMoney, percentChange, useMoneyMeta, type MoneyStats } from "@/lib/money";
import { cn } from "@/lib/utils";
import { GoalBadge } from "@/components/savings/parts";
import { PlusNote } from "./plus-note";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year", advanced: true },
] as const;
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAY_LETTERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const span = (days: number) => (days === 365 ? "year" : `${days} days`);

function Mini({ label, value, caption, highlight }: { label: string; value: string; caption: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-emerald-50 dark:bg-emerald-950/40" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-2xl font-bold leading-tight">{value}</p>
      <p className="text-[13px] text-muted-foreground">{caption}</p>
    </div>
  );
}

function Delta({ now, before, good }: { now: number; before: number | undefined; good: "up" | "down" }) {
  const pct = before === undefined ? null : percentChange(now, before);
  if (pct === null) return null;
  const better = good === "up" ? pct >= 0 : pct <= 0;
  return <span className={cn("font-semibold", better ? "text-success" : "text-red-700 dark:text-red-400")}>{pct > 0 ? "+" : pct < 0 ? "−" : ""}{Math.abs(pct)}%</span>;
}

/** Income and spending side by side for each day, week or month, with what was saved as a line. */
/** Day by day, one salary day dwarfs every other bar, so longer day ranges show running totals. */
const runningTotals = (stats: MoneyStats) => stats.bucket === "day" && stats.buckets.length > 7;

function RunningTotals({ stats }: { stats: MoneyStats }) {
  const W = 900, H = 220, top = 12, bottom = 24;
  const b = stats.buckets;
  let earned = 0, spent = 0;
  const pts = b.map((x) => ({ from: x.from, earned: (earned += x.earned), spent: (spent += x.spent) }));
  const max = Math.max(1, earned, spent) * 1.08;
  const step = W / b.length;
  const xAt = (i: number) => i * step + step / 2;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const path = (key: "earned" | "spent") => pts.map((p, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");
  const last = pts.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`Running totals: income ${formatMoney(earned, stats.currency)}, spent ${formatMoney(spent, stats.currency)}`}>
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="stroke-border" />
      <path d={path("earned")} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-primary dark:stroke-success" />
      <path d={path("spent")} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-amber-500 dark:stroke-amber-400" />
      {pts.map((p, i) => (
        <rect key={p.from} x={i * step} y={top} width={step} height={H - top - bottom} fill="transparent">
          <title>{`${formatShortDate(p.from)}: income so far ${formatMoney(p.earned, stats.currency)}, spent so far ${formatMoney(p.spent, stats.currency)}`}</title>
        </rect>
      ))}
      <circle cx={xAt(last)} cy={y(earned)} r={4} className="fill-primary dark:fill-success" />
      <circle cx={xAt(last)} cy={y(spent)} r={4} className="fill-amber-500 dark:fill-amber-400" />
      {b.map((x, i) => (b.length - 1 - i) % 7 === 0 && (
        <text key={`t${x.from}`} x={xAt(i)} y={H - 6} textAnchor={i === last ? "end" : "middle"} fontSize="11" className="fill-muted-foreground">{i === last ? "Today" : formatDayMonth(x.from)}</text>
      ))}
    </svg>
  );
}

function IncomeVsSpending({ stats }: { stats: MoneyStats }) {
  if (runningTotals(stats)) return <RunningTotals stats={stats} />;
  const W = 900, H = 220, top = 12, bottom = 24;
  const b = stats.buckets;
  const max = Math.max(1, ...b.map((x) => Math.max(x.spent, x.earned))) * 1.08;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const bw = W / b.length;
  const gap = Math.min(10, bw * 0.2);
  const half = (bw - gap) / 2;
  const tickEvery = stats.bucket === "day" ? (b.length <= 7 ? 1 : 7) : stats.bucket === "week" ? 2 : 1;
  const label = (x: MoneyStats["buckets"][number], i: number) =>
    stats.bucket === "month" ? formatMonthShort(x.from.slice(0, 7)) : stats.bucket === "week" ? formatDayMonth(x.from) : b.length <= 7 ? formatWeekdayShort(x.from) : i === b.length - 1 ? "Today" : formatDayMonth(x.from);
  const title = (x: MoneyStats["buckets"][number]) =>
    `${stats.bucket === "day" ? formatShortDate(x.from) : formatRange(x.from, x.to)}: spent ${formatMoney(x.spent, stats.currency)}${x.earned ? `, income ${formatMoney(x.earned, stats.currency)}` : ""}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`Income and spending by ${stats.bucket}`}>
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="stroke-border" />
      {b.map((x, i) => {
        const x0 = i * bw + gap / 2;
        return (
          <g key={x.from}>
            <title>{title(x)}</title>
            {x.earned > 0 && <rect x={x0} y={y(x.earned)} width={half} height={y(0) - y(x.earned)} rx={Math.min(4, half / 3)} className="fill-primary dark:fill-success" />}
            {x.spent > 0 && <rect x={x0 + half} y={y(x.spent)} width={half} height={y(0) - y(x.spent)} rx={Math.min(4, half / 3)} className="fill-amber-500 dark:fill-amber-400" />}
          </g>
        );
      })}
      {b.map((x, i) => (b.length - 1 - i) % tickEvery === 0 && (
        <text key={`t${x.from}`} x={i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" className="fill-muted-foreground">{label(x, i)}</text>
      ))}
    </svg>
  );
}

function TopCategories({ stats, index }: { stats: MoneyStats; index: ReturnType<typeof categoryIndex> }) {
  const [open, setOpen] = React.useState<string | null>(null);
  if (!stats.topCategories.length) return <p className="text-sm text-muted-foreground">No spending in this range.</p>;
  return (
    <ul>
      {stats.topCategories.map((c) => {
        const info = index.get(c.key);
        const isOpen = open === c.key;
        const row = (
          <>
            <CategoryBadge icon={info?.category.icon ?? "circle-dot"} color={info?.category.color ?? "slate"} size="sm" />
            <span className="flex min-w-0 flex-1 items-center gap-1 truncate text-[15px]">
              {info?.name ?? "Other"}
              {c.subcategories.length > 0 && <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden />}
            </span>
            <span className="text-[15px] font-semibold tabular-nums">{formatMoney(c.amount, stats.currency, { whole: true })}</span>
            <span className="w-14 text-right text-[13px] tabular-nums">{!stats.previous ? null : c.previous ? <Delta now={c.amount} before={c.previous} good="down" /> : <span className="text-muted-foreground">New</span>}</span>
          </>
        );
        return (
          <li key={c.key}>
            {c.subcategories.length ? (
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.key)} className="flex w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{row}</button>
            ) : (
              <div className="flex items-center gap-3 py-2">{row}</div>
            )}
            {isOpen && (
              <ul className="mb-1 pl-10">
                {c.subcategories.map((s) => (
                  <li key={s.key ?? "none"} className="flex items-center gap-3 py-1 text-sm text-muted-foreground">
                    <span className="flex-1 truncate">{s.key ? (index.get(s.key)?.name ?? "Other") : "Other"}</span>
                    <span className="tabular-nums">{formatMoney(s.amount, stats.currency, { whole: true })}</span>
                    <span className="w-14 text-right text-[13px] tabular-nums">{Math.round((s.amount / c.amount) * 100)}%</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Movers({ stats, index }: { stats: MoneyStats; index: ReturnType<typeof categoryIndex> }) {
  if (!stats.previous) return <p className="text-sm text-muted-foreground">Shows once Loop has the {span(stats.rangeDays)} before this range to compare with.</p>;
  if (!stats.movers.length) return <p className="text-sm text-muted-foreground">No category moved much: none changed by {formatMoney(50000, stats.currency, { whole: true })} and 20% or more.</p>;
  return (
    <ul>
      {stats.movers.map((m) => {
        const diff = m.amount - m.previous;
        const pct = percentChange(m.amount, m.previous);
        const name = m.parent ? categoryLabel(index, m.parent, m.key) : (index.get(m.key)?.name ?? "Other");
        return (
          <li key={m.key} className="flex items-center gap-3 border-b py-2.5 last:border-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{name}</span>
              <span className="block text-[13px] text-muted-foreground">{diff > 0 ? "Up" : "Down"} {formatMoney(Math.abs(diff), stats.currency, { whole: true })} on the {span(stats.rangeDays)} before</span>
            </span>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", diff > 0 ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300" : "bg-accent text-success")}>
              {pct === null ? "New" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Weekdays({ stats }: { stats: MoneyStats }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const vals = order.map((i) => stats.byWeekday[i] ?? null);
  const max = Math.max(1, ...vals.map((v) => v ?? 0));
  const top = order[vals.indexOf(Math.max(...vals.map((v) => v ?? -1)))];
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">Spending by weekday</p>
      <ol className="mt-3 flex h-24 items-end gap-1.5" aria-label="Average spending by weekday">
        {vals.map((v, i) => (
          <li key={i} aria-label={`${WEEKDAY_NAMES[order[i]!]}: ${v === null ? "no data" : formatMoney(v, stats.currency, { whole: true })}`} className="flex h-full flex-1 items-end">
            <div className={cn("w-full rounded-md", order[i] === top ? "bg-amber-500 dark:bg-amber-400" : "bg-amber-500/45 dark:bg-amber-400/45")} style={{ height: `${((v ?? 0) / max) * 100}%` }} />
          </li>
        ))}
      </ol>
      <div aria-hidden className="mt-1.5 flex gap-1.5 text-[11px] text-muted-foreground">{order.map((i) => <span key={i} className="flex-1 text-center">{WEEKDAY_LETTERS[i]}</span>)}</div>
      <p className="mt-2 text-[13px] text-muted-foreground">
        {stats.spent && top !== undefined ? `${WEEKDAY_NAMES[top]}s cost the most: ${formatMoney(stats.byWeekday[top] ?? 0, stats.currency, { whole: true })} on average.` : "Shows once you log some spending."}
      </p>
    </div>
  );
}

function Largest({ stats, index }: { stats: MoneyStats; index: ReturnType<typeof categoryIndex> }) {
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-sm font-semibold">Largest expenses</p>
      {stats.largest.length === 0 ? (
        <p className="mt-2 text-[13px] text-muted-foreground">None in this range.</p>
      ) : (
        <ul className="mt-1">
          {stats.largest.slice(0, 4).map((e, i) => (
            <li key={i} className="flex items-center gap-2 border-b py-1.5 text-sm last:border-0">
              <span className="min-w-0 flex-1 truncate">{e.note || categoryLabel(index, e.category, e.subcategory)} <span className="text-muted-foreground">· {formatDayMonth(e.date)}</span></span>
              <b className="font-semibold tabular-nums">{formatMoney(e.amount, stats.currency, { whole: true })}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HabitsAndMoney({ stats, onPlus }: { stats: MoneyStats; onPlus: () => void }) {
  const h = stats.habits;
  return (
    <div className="rounded-2xl border p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold">Habits and money {!stats.pro && <PlusTag />}</p>
      {!stats.pro ? (
        <>
          <p className="mt-2 text-[13px] text-muted-foreground">See whether you spend less on days you keep your habits.</p>
          <button type="button" onClick={onPlus} className="mt-2 text-sm font-semibold underline underline-offset-2">What’s Loop Plus?</button>
        </>
      ) : h ? (
        <>
          <p className="mt-2 font-display text-2xl font-bold">{formatMoney(h.goodAverage, stats.currency, { whole: true })} vs {formatMoney(h.otherAverage, stats.currency, { whole: true })}</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Average spent on days you did 80%+ of your habits ({h.goodDays} days) vs other days ({h.otherDays} days).</p>
        </>
      ) : (
        <p className="mt-2 text-[13px] text-muted-foreground">Needs at least 14 days each of strong and weaker habit days in this range.{stats.rangeDays < 90 ? " Try 90 days." : ""}</p>
      )}
    </div>
  );
}

/** What went into savings goals in the range, by goal. Left out when nothing did. */
function SetAside({ stats }: { stats: MoneyStats }) {
  const { total, byGoal } = stats.goals ?? { total: 0, byGoal: [] };
  if (!byGoal.length) return null;
  const max = Math.max(1, ...byGoal.map((g) => Math.abs(g.amount)));
  const money = (n: number) => formatMoney(n, stats.currency, { whole: true });
  return (
    <section aria-label="Set aside for goals" className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 rounded-2xl border p-4 sm:grid-cols-[180px_minmax(0,1fr)]">
      <div>
        <p className="text-sm font-semibold">{total < 0 ? "Taken out of goals" : "Set aside for goals"}</p>
        <p className="font-display text-2xl font-bold">{money(Math.abs(total))}</p>
        <p className="text-[13px] text-muted-foreground">{stats.income > 0 && total > 0 ? `${Math.round((total / stats.income) * 100)}% of income` : "Added minus taken out"}</p>
      </div>
      <ul className="flex flex-col gap-1">
        {byGoal.slice(0, 5).map((g) => (
          <li key={g.id}>
            <Link href={`/money/goals/${g.id}`} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg py-1 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[28px_140px_minmax(0,1fr)_88px]">
              <GoalBadge icon={g.icon} color={g.color} size="sm" />
              <span className="truncate text-[15px]">{g.name}</span>
              <span className="hidden h-2.5 rounded-md bg-muted sm:block" aria-hidden>
                <span className={cn("block h-full rounded-md", g.amount < 0 ? "bg-amber-500" : "bg-primary dark:bg-success")} style={{ width: `${(Math.abs(g.amount) / max) * 100}%` }} />
              </span>
              <span className="text-right text-[15px] font-semibold tabular-nums">{money(g.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The Money card on the Analytics page. Hidden until something has been logged. */
export function MoneyAnalytics() {
  const { version: habitsVersion } = useHabits();
  const { version } = useMoneyMeta();
  const [range, setRange] = React.useState(30);
  const [plusNote, setPlusNote] = React.useState<string | null>(null);
  const [stats, setStats] = React.useState<MoneyStats>();
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    api.get<MoneyStats>(`/analytics/money?range=${range}`).then(
      (s) => !cancelled && (setStats(s), setError(false)),
      () => !cancelled && setError(true)
    );
    return () => {
      cancelled = true;
    };
  }, [range, version, habitsVersion]);

  const index = React.useMemo(() => categoryIndex(stats?.categories ?? []), [stats?.categories]);
  if ((error && !stats) || (stats && !stats.started)) return null;
  const locked = stats ? !stats.pro : false;
  const cur = stats?.currency ?? "INR";

  return (
    <Card className="px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MoneyIcon />
          <div>
            <h2 className="text-[22px] font-semibold">Money</h2>
            <p className="text-sm text-muted-foreground">{stats ? `Last ${span(range)} · ${formatRange(stats.from, stats.to)}` : "Income and spending"}</p>
          </div>
        </div>
        <div role="radiogroup" aria-label="Money range" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 text-sm">
          {RANGES.map((r) => (
            <button key={r.days} type="button" role="radio" aria-checked={range === r.days}
              onClick={() => ("advanced" in r && locked ? setPlusNote("A year of money comes with Loop Plus. See your income and spending month by month.") : (setPlusNote(null), setRange(r.days)))}
              className={cn("min-h-9 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", range === r.days ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {r.label}
              {"advanced" in r && locked && <PlusTag className="ml-1 align-[1px]" />}
            </button>
          ))}
        </div>
      </div>
      {plusNote && <PlusNote floating onClose={() => setPlusNote(null)}>{plusNote}</PlusNote>}

      {!stats ? (
        <div aria-busy="true" className="mt-5 flex flex-col gap-4">
          <span className="sr-only" role="status">Loading money analytics…</span>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Mini label="Income" value={formatMoney(stats.income, cur, { whole: true })} caption={stats.previous ? <><Delta now={stats.income} before={stats.previous.income} good="up" /> vs the {span(range)} before</> : `In the last ${span(range)}`} />
            <Mini label="Spent" value={formatMoney(stats.spent, cur, { whole: true })} caption={stats.previous ? <><Delta now={stats.spent} before={stats.previous.spent} good="down" /> vs the {span(range)} before</> : `${stats.entryCount} entries`} />
            <Mini highlight label="Saved" value={formatMoney(stats.saved, cur, { whole: true })} caption={stats.savingsRate === null ? "Add income to see your savings rate" : <>Savings rate {stats.savingsRate}%{stats.previous?.savingsRate != null && <> · <span className={cn("font-semibold", stats.savingsRate >= stats.previous.savingsRate ? "text-success" : "text-red-700 dark:text-red-400")}>{stats.savingsRate >= stats.previous.savingsRate ? "+" : "−"}{Math.abs(stats.savingsRate - stats.previous.savingsRate)} pts</span></>}</>} />
            <Mini label="Average spend" value={`${formatMoney(stats.averagePerDay, cur, { whole: true })}/day`} caption="Days with nothing spent count too" />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{runningTotals(stats) ? "Income vs spending, running total" : `Income vs spending, by ${stats.bucket}`}</p>
            <div className="flex gap-4 text-[13px] text-muted-foreground" aria-hidden>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-primary dark:bg-success" />Income</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-500 dark:bg-amber-400" />Spent</span>
            </div>
          </div>
          <IncomeVsSpending stats={stats} />

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-1 text-sm font-semibold">Top categories</p>
              <TopCategories stats={stats} index={index} />
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">Biggest movers</p>
              <Movers stats={stats} index={index} />
            </div>
          </div>

          <SetAside stats={stats} />

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Weekdays stats={stats} />
            <Largest stats={stats} index={index} />
            <HabitsAndMoney stats={stats} onPlus={() => setPlusNote("The link between your habits and your spending comes with Loop Plus.")} />
          </div>
        </>
      )}
    </Card>
  );
}
