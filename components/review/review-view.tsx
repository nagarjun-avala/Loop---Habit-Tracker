"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarCheck2, ChevronLeft, ChevronRight, CloudOff } from "lucide-react";
import { MoodFace } from "@/components/mood/mood-face";
import { ReviewBodySkeleton, ReviewSkeleton } from "@/components/skeletons/page-skeletons";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { api } from "@/lib/api";
import { formatWeekdayLong, formatWeekdayShort } from "@/lib/format";
import { useHabits } from "@/lib/habits-context";
import { categoryIndex, formatMoney, percentChange, useMoneyMeta } from "@/lib/money";
import { moodName, moodNumber } from "@/lib/mood";
import { describeHighlight, perfectDaysLine, reviewTitle, signed, waterGoal, type Review, type ReviewHighlight, type ReviewMoney, type ReviewMood, type ReviewSleep, type ReviewWater } from "@/lib/review";
import { hm } from "@/lib/sleep";
import { useTasks } from "@/lib/tasks-context";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { litres } from "@/lib/water";
import { FocusCard } from "./focus-card";
import { HabitGrid } from "./habit-grid";
import { AreaCard, AreaIcon, better, Delta, type ReviewArea } from "./parts";
import { ReviewTasksCard } from "./review-tasks";
import { WeekBars } from "./week-bars";
import { tr, trn } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

const ARROW = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Arrow({ week, label, children }: { week: string | null; label: string; children: React.ReactNode }) {
  if (!week) return <span aria-hidden className={cn(ARROW, "opacity-40")}>{children}</span>;
  return <Link href={`/review?week=${week}`} scroll={false} aria-label={label} className={cn(ARROW, "hover:bg-muted")}>{children}</Link>;
}

interface Tile {
  area: ReviewArea;
  label: string;
  value: string;
  note: React.ReactNode;
}

/** The figures at the top: one for each area with something logged. */
function tilesOf(r: Review): Tile[] {
  const out: Tile[] = [];
  const change = (delta: number | null, text: (n: number) => string, rest: string) => (delta === null ? rest : <><Delta good={better(delta)}>{delta === 0 ? tr("Same") : text(delta)}</Delta> · {rest}</>);
  const daily = (delta: number | null, text: (n: number) => string) => (delta === null ? tr("a day on average") : delta === 0 ? tr("a day, same as before") : trx("<d>{change}</d> a day", { d: (s) => <Delta good={better(delta)}>{s}</Delta> }, { change: text(delta) }));
  if (r.habits) out.push({ area: "habits", label: tr("Habits"), value: r.habits.percent === null ? "–" : `${r.habits.percent}%`, note: change(r.habits.delta, (n) => tr("{change} pts", { change: signed(n) }), tr("{done} of {total} done", { done: r.habits.done, total: r.habits.counted })) });
  if (r.sleep) out.push({ area: "sleep", label: tr("Sleep"), value: hm(r.sleep.averageMinutes), note: daily(r.sleep.delta, (n) => signed(n, hm)) });
  if (r.water) out.push({ area: "water", label: tr("Water"), value: r.water.averageMl === null ? "–" : litres(r.water.averageMl), note: r.water.averageMl === null ? tr("Counts once today is over") : daily(r.water.delta, (n) => signed(n, litres)) });
  if (r.mood) out.push({ area: "mood", label: tr("Mood"), value: moodName(r.mood.average), note: <>{r.mood.delta !== null && <><Delta good={null}>{signed(r.mood.delta, moodNumber)}</Delta> · </>}{tr("{n} out of 5", { n: moodNumber(r.mood.average) })}</> });
  if (r.tasks) out.push({ area: "tasks", label: tr("To-dos"), value: tr("{n} done", { n: r.tasks.done }), note: change(r.tasks.delta, (n) => signed(n), r.tasks.openCount ? tr("{n} still open", { n: r.tasks.openCount }) : tr("none left open")) });
  if (r.money) {
    const m = r.money;
    const percent = m.previousSpent ? percentChange(m.spent, m.previousSpent) : null;
    const came = m.income ? tr("{amount} in", { amount: formatMoney(m.income, m.currency, { whole: true }) }) : tr("nothing in");
    out.push({ area: "money", label: tr("Spent"), value: formatMoney(m.spent, m.currency, { whole: true }), note: percent === null ? came : <><Delta good={better(-percent)}>{percent === 0 ? tr("Same") : `${signed(percent)}%`}</Delta> · {came}</> });
  }
  return out;
}

const TILE_COLUMNS: Record<number, string> = { 1: "", 2: "", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-3" };

function Tiles({ review }: { review: Review }) {
  const tiles = tilesOf(review);
  return (
    <ul aria-label={tr("The week in figures")} className={cn("grid grid-cols-2 gap-3 md:gap-4", TILE_COLUMNS[tiles.length])}>
      {tiles.map((t, i) => (
        <li key={t.area} className={cn("rounded-3xl border bg-card p-4 md:p-5", tiles.length % 2 === 1 && i === tiles.length - 1 && "max-lg:col-span-2")}>
          <p className="flex items-center gap-2.5 text-[15px] text-muted-foreground"><AreaIcon area={t.area} />{t.label}</p>
          <p className="mt-2.5 whitespace-nowrap font-display text-2xl font-bold leading-tight sm:text-[28px]">{t.value}</p>
          <p className="mt-1 text-[13px] text-muted-foreground">{t.note}</p>
        </li>
      ))}
    </ul>
  );
}

function Highlights({ title, items, empty, review }: { title: string; items: ReviewHighlight[]; empty: string; review: Review }) {
  return (
    <Card className="px-5 py-6 md:px-7">
      <h2 className="text-[22px] font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul aria-label={title} className="mt-1.5">
          {items.map((h) => {
            const { title: head, detail } = describeHighlight(h, review);
            return (
              <li key={h.area === "habits" ? h.id : h.area} className="flex gap-3 border-b py-3.5 last:border-b-0 last:pb-0">
                <AreaIcon area={h.area} />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{head}</p>
                  <p className="break-words text-sm text-muted-foreground">{detail}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

const clockLike = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min) % 60).padStart(2, "0")}`;

function SleepWeek({ sleep, days, className }: { sleep: ReviewSleep; days: string[]; className?: string }) {
  return (
    <AreaCard area="sleep" title={tr("Sleep")} line={tr("Goal of {goal} met on {met} of {days} days", { goal: hm(sleep.goalMinutes), met: sleep.goalMet, days: sleep.loggedDays })} className={className}>
      <WeekBars label={tr("Sleep each day")} days={days} values={sleep.days} full={hm} short={clockLike} goal={sleep.goalMinutes} colour={(i) => ((sleep.days[i] ?? 0) >= sleep.goalMinutes ? "bg-indigo-500 dark:bg-indigo-400" : "bg-indigo-500/45 dark:bg-indigo-400/45")} />
    </AreaCard>
  );
}

function WaterWeek({ water, days, className }: { water: ReviewWater; days: string[]; className?: string }) {
  const goal = waterGoal(water);
  const met = (i: number) => {
    const d = water.days[i];
    return !!d && (!d.targetMl || d.totalMl >= d.targetMl); // with no goal, no day falls short
  };
  const line = water.countedDays ? goal ? tr("Goal of {goal} met on {met} of {days} days", { goal: litres(goal), met: water.goalMet, days: water.countedDays }) : tr("Goal met on {met} of {days} days", { met: water.goalMet, days: water.countedDays }) : water.averageMl === null ? tr("Days count once they’re over") : tr("No daily goal set");
  return (
    <AreaCard area="water" title={tr("Water")} line={line} className={className}>
      <WeekBars label={tr("Water each day")} days={days} values={water.days.map((d) => d?.totalMl ?? null)} full={litres} short={(ml) => (ml / 1000).toFixed(1)} goal={goal} colour={(i) => (met(i) ? "bg-sky-500 dark:bg-sky-400" : "bg-sky-500/45 dark:bg-sky-400/45")} />
    </AreaCard>
  );
}

function MoodWeek({ mood, days }: { mood: ReviewMood; days: string[] }) {
  return (
    <AreaCard area="mood" title={tr("Mood")} line={trn(mood.loggedDays, "Logged on {n} day", "Logged on {n} days")}>
      <ol aria-label={tr("Mood each day")} className="mt-5 grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          const m = mood.days[i] ?? null;
          return (
            <li key={d} className="flex flex-col items-center gap-1 text-center text-xs">
              <span className="sr-only">{`${formatWeekdayLong(d)}: ${m === null ? tr("nothing logged") : moodName(m)}`}</span>
              {m === null ? <span aria-hidden className="h-8 w-8 rounded-full border-2 border-dashed border-check" /> : <span aria-hidden className="text-rose-700 dark:text-rose-300"><MoodFace level={Math.round(m)} className="h-8 w-8" /></span>}
              <span aria-hidden className="text-muted-foreground">{formatWeekdayShort(d)}</span>
              {/* Telugu names are wider than a day: the face says it */}
              <span aria-hidden className="font-semibold [&:lang(te)]:hidden">{m === null ? "–" : moodName(m)}</span>
            </li>
          );
        })}
      </ol>
    </AreaCard>
  );
}

function MoneyWeek({ money, days }: { money: ReviewMoney; days: string[] }) {
  const { meta } = useMoneyMeta();
  const names = categoryIndex(meta?.categories ?? []);
  const whole = (n: number) => formatMoney(n, money.currency, { whole: true });
  const top = [...money.top.map((c) => ({ key: c.key, name: names.get(c.key)?.name ?? tr("Other"), amount: c.amount })), ...(money.otherAmount ? [{ key: "rest", name: tr("Everything else"), amount: money.otherAmount }] : [])];
  const max = Math.max(1, ...top.map((c) => c.amount));
  const highest = Math.max(...money.days);
  const most = money.days.filter((d) => d === highest).length === 1 ? money.days.indexOf(highest) : -1;
  return (
    <AreaCard area="money" title={tr("Money")} line={money.income ? tr("{spent} spent, {income} in", { spent: whole(money.spent), income: whole(money.income) }) : tr("{amount} spent", { amount: whole(money.spent) })}>
      {money.spent > 0 && (
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
          <div>
            <WeekBars label={tr("Spent each day")} days={days} values={money.days} full={whole} short={whole} colour={() => "bg-amber-500"} wideOnly />
            {most >= 0 && <p className="mt-3 text-sm text-muted-foreground">{tr("{weekday} cost the most: {amount}.", { weekday: formatWeekdayLong(days[most]!), amount: whole(highest) })}</p>}
          </div>
          <ul aria-label={tr("Where it went")} className="flex flex-col gap-3 lg:mt-5">
            {top.map((c) => (
              <li key={c.key}>
                <div className="flex items-baseline justify-between gap-3 text-[15px]"><span className="min-w-0 truncate">{c.name}</span><span className="font-semibold">{whole(c.amount)}</span></div>
                <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary dark:bg-success" style={{ width: `${(c.amount / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AreaCard>
  );
}

function ReviewBody({ review: r }: { review: Review }) {
  const side = r.focus.editable || !!r.focus.text || !!r.tasks || !!r.mood;
  // sleep and water sit side by side; one of them alone takes the full width
  const alone = r.sleep && r.water ? "" : "md:col-span-2";

  return (
    <>
      <Tiles review={r} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Highlights title={tr("Went well")} items={r.good} review={r} empty={r.current ? tr("It’s early. This fills in as the week goes on.") : tr("No big changes for the better this week. Steady counts too.")} />
        <Highlights title={tr("Keep an eye on")} items={r.watch} review={r} empty={r.current ? tr("Nothing so far.") : tr("Nothing slipped this week.")} />
      </div>
      {/* on a phone the focus comes right after the highlights; on wider screens it tops the side column, with mood and tasks under it */}
      <div className={cn("grid grid-cols-1 items-start gap-6", side && "lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]")}>
        <FocusCard key={r.focus.week} focus={r.focus} className="lg:col-start-2 lg:row-start-1" />
        <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {r.habits && (
            <AreaCard area="habits" title={tr("Habits")} line={perfectDaysLine(r.habits.perfectDays)} className="md:col-span-2">
              <HabitGrid days={r.days} rows={r.habits.rows} />
            </AreaCard>
          )}
          {r.sleep && <SleepWeek sleep={r.sleep} days={r.days} className={alone} />}
          {r.water && <WaterWeek water={r.water} days={r.days} className={alone} />}
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-2">
          {r.mood && <MoodWeek mood={r.mood} days={r.days} />}
          {r.tasks && <ReviewTasksCard key={r.week} tasks={r.tasks} />}
        </div>
      </div>
      {r.money && <MoneyWeek money={r.money} days={r.days} />}
    </>
  );
}

/** One week looked back on. `?week=` is any day in it; without it, the last finished week. */
export function ReviewView() {
  const week = useSearchParams().get("week");
  const { version, today } = useHabits();
  const { version: tasksVersion } = useTasks();
  const { data, error } = useApi<Review>(`/review${week ? `?week=${encodeURIComponent(week)}` : ""}`, `${today}:${version}:${tasksVersion}`);

  // opening last week's review is what the "Your week" card on Today is for, so it can go
  const seen = data && !data.current && data.focus.editable && data.hasData ? data.week : null;
  React.useEffect(() => {
    if (seen) api.put(`/review/${seen}`, { seen: true }).catch(() => undefined);
  }, [seen]);

  if (error && !data) {
    return <EmptyState icon={CloudOff} title={tr("Couldn’t load your review")} description={error} action={<Link href="/review" className="font-semibold text-success hover:underline">{tr("Open last week")}</Link>} />;
  }
  if (!data) return <ReviewSkeleton />;

  // the week asked for is on its way: keep the heading, and don't show another week's figures under it
  const loading = week !== null && (week < data.week || week > data.to);
  return (
    <>
      <header>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{data.current ? tr("Weekly review · so far") : tr("Weekly review")}</p>
          <ThemeToggle />
        </div>
        <div className="mt-1 flex items-center gap-3 max-sm:justify-between md:gap-4">
          <Arrow week={data.previousWeek} label={tr("The week before")}><ChevronLeft className="h-5 w-5" aria-hidden /></Arrow>
          <h1 className="text-center text-2xl font-semibold md:text-[40px] md:leading-tight">{reviewTitle(data)}</h1>
          <Arrow week={data.nextWeek} label={tr("The week after")}><ChevronRight className="h-5 w-5" aria-hidden /></Arrow>
        </div>
      </header>
      {loading && !error ? (
        <ReviewBodySkeleton />
      ) : loading ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">{tr("Couldn’t load that week.")} {error}</p>
      ) : data.hasData ? (
        <ReviewBody review={data} />
      ) : (
        <>
          <EmptyState icon={CalendarCheck2} title={data.current ? tr("Nothing to look back on yet") : tr("Nothing logged this week")} description={data.current ? tr("Your habits, sleep, water, mood, to-dos and money will add up here as the week goes on.") : tr("Habits, sleep, water, mood, to-dos and money you log show up here, side by side.")} />
          <FocusCard key={data.focus.week} focus={data.focus} />
        </>
      )}
    </>
  );
}
