"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionError, SectionNote } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { PeriodIcon } from "@/components/period/parts";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/calendar";
import { formatDayMonth, formatRange } from "@/lib/format";
import { countOf, tr, trn } from "@/lib/i18n";
import { DOCTOR_LINES, FLOW_KEYS, FLOWS, SYMPTOMS, type Cycle, type PeriodAnswer, type PeriodOverview, type Usual } from "@/lib/period";
import { cn } from "@/lib/utils";

/** Cycles listed one by one. */
const CYCLES_SHOWN = 7;

function Stat({ label, value, caption, highlight }: { label: string; value: string; caption: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-pink-50 dark:bg-pink-950/50" : "border")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

function Panel({ title, caption, children }: { title: string; caption: string; children?: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-2xl border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-[13px] text-muted-foreground">{caption}</p>
      {children}
    </section>
  );
}

function usualCaption(u: Usual, kind: "cycle" | "period") {
  if (u.from === "given") return tr("The length you gave");
  if (u.from === "default") return kind === "cycle" ? tr("A common length, until you’ve logged two full cycles") : tr("A common length, until you’ve logged two periods");
  if (u.shortest === u.longest) return kind === "cycle" ? tr("The same over {count} cycles", { count: u.count }) : tr("The same over {count} periods", { count: u.count });
  const v = { from: u.shortest!, to: u.longest!, count: u.count };
  return kind === "cycle" ? tr("{from} to {to} days over {count} cycles", v) : tr("{from} to {to} days over {count} periods", v);
}

function CycleRow({ cycle: c, scale }: { cycle: Cycle; scale: number }) {
  const length = c.current ? tr("Day {n}", { n: c.days }) : countOf(c.days, "day");
  const w = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
  return (
    <li className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center gap-3 text-sm">
      <span>{formatDayMonth(c.start)}</span>
      <span role="img" aria-label={trn(c.periodDays, "Period {n} day", "Period {n} days")} className="relative h-3">
        <span className="absolute inset-y-0 left-0 rounded-full bg-track" style={{ width: w(c.days) }} />
        <span className="absolute inset-y-0 left-0 rounded-full bg-pink-300" style={{ width: w(Math.min(c.periodDays, c.days)) }} />
      </span>
      <span className="text-right font-semibold">{length}</span>
      {!c.current && !c.counted && <span className="col-start-2 -mt-1 text-[13px] text-muted-foreground">{tr("Not counted: a period may be missing")}</span>}
    </li>
  );
}

function Noted({ noted }: { noted: PeriodOverview["noted"] }) {
  const { cycles, symptoms } = noted;
  if (!cycles || !symptoms.length) return <Panel title={tr("What you noted")} caption={cycles ? tr("Symptoms you note show up here.") : tr("Shows after your first full cycle.")} />;
  return (
    <Panel title={tr("What you noted")} caption={trn(cycles, "In your last full cycle", "In how many of your last {n} full cycles")}>
      <ul className="mt-3 flex flex-col gap-3">
        {symptoms.slice(0, 6).map((s) => {
          const times = tr("{n} of {total}", { n: s.cycles, total: cycles });
          const days = s.fromDay === null ? "" : s.fromDay === s.toDay ? tr("mostly day {n}", { n: s.fromDay }) : tr("mostly days {from} to {to}", { from: s.fromDay, to: s.toDay! });
          return (
            <li key={s.symptom} className="text-sm">
              <p className="flex items-baseline justify-between gap-3">
                <span>{tr(SYMPTOMS[s.symptom])}</span>
                <span className="text-right text-[13px] text-muted-foreground">{[times, days].filter(Boolean).join(", ")}</span>
              </p>
              <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track"><div className="h-full rounded-full bg-pink-300" style={{ width: `${(s.cycles / cycles) * 100}%` }} /></div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function FlowByDay({ days }: { days: PeriodOverview["flowByDay"] }) {
  if (!days.length) return <Panel title={tr("Flow by day")} caption={tr("Shows once you’ve logged your flow.")} />;
  const level = (f: (typeof days)[number]["flow"]) => FLOW_KEYS.indexOf(f) + 1;
  return (
    <Panel title={tr("Flow by day")} caption={tr("What you logged most often on each day of a period")}>
      <ol className="mt-4 flex items-end gap-1.5">
        {days.slice(0, 8).map(({ day, flow }) => (
          <li key={day} aria-label={`${tr("Day {n}", { n: day })}: ${tr(FLOWS[flow])}`} className="flex min-w-0 flex-1 flex-col items-center text-center text-[11px] text-muted-foreground">
            <span aria-hidden className="max-w-full break-words">{tr(FLOWS[flow])}</span>
            <span aria-hidden className={cn("mt-1 w-full rounded-t-md", flow === "heavy" ? "bg-pink-400" : "bg-pink-300")} style={{ height: level(flow) * 20 }} />
            <span aria-hidden className="mt-1 text-xs">{day}</span>
          </li>
        ))}
      </ol>
      <p aria-hidden className="mt-0.5 text-center text-xs text-muted-foreground">{tr("Day of the period")}</p>
    </Panel>
  );
}

/** The Period tab on the Analytics page. */
export function PeriodAnalytics() {
  const [data, setData] = React.useState<PeriodAnswer>();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    api.get<PeriodAnswer>("/period").then((d) => !cancelled && setData(d), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed || (data && !data.settings)) return <SectionError title={tr("Period")} />;
  if (!data) {
    return (
      <Card aria-busy="true" className="flex flex-col gap-4 px-5 py-6 md:px-7">
        <span className="sr-only" role="status">{tr("Loading…")}</span>
        <Skeleton className="h-9 w-40" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
        <Skeleton className="h-52 rounded-2xl" />
      </Card>
    );
  }
  if (!data.settings) return null;
  if (!data.periods.length) {
    return <SectionNote title={tr("Period")} action={<Button asChild><Link href="/?tab=period">{tr("Log a period")}</Link></Button>}>{tr("Log your period on Today, and your cycles show here.")}</SectionNote>;
  }

  const { next, usualCycle, usualPeriod, today } = data;
  const cycles = data.cycles.slice(0, CYCLES_SHOWN);
  const scale = Math.max(...cycles.filter((c) => c.current || c.counted).map((c) => c.days), usualCycle.days);
  return (
    <Card role="region" aria-labelledby="period-analytics-title" className="px-5 py-6 md:px-7">
      <div className="flex items-center gap-2.5">
        <PeriodIcon />
        <div>
          <h2 id="period-analytics-title" className="text-[22px] font-semibold">{tr("Period")}</h2>
          <p className="text-sm text-muted-foreground">{tr("Your last cycles, from the first day of one period to the day before the next")}</p>
        </div>
      </div>

      <div className={cn("mt-5 grid grid-cols-1 gap-3", next ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        <Stat highlight label={tr("Usual cycle")} value={countOf(usualCycle.days, "day")} caption={usualCaption(usualCycle, "cycle")} />
        <Stat label={tr("Usual period")} value={countOf(usualPeriod.days, "day")} caption={usualCaption(usualPeriod, "period")} />
        {next && <Stat label={tr("Next period")} value={formatShortDate(next.date)} caption={today > next.to ? tr("Later than expected") : tr("Most likely {range}", { range: formatRange(next.from, next.to) })} />}
      </div>

      <section aria-labelledby="cycles-title" className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h3 id="cycles-title" className="text-sm font-semibold">{tr("Cycle by cycle")}</h3>
          <p aria-hidden className="flex gap-4 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-pink-300" />{tr("Period days")}</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-track" />{tr("Rest of the cycle")}</span>
          </p>
        </div>
        <ul className="mt-3 flex flex-col gap-3">{cycles.map((c) => <CycleRow key={c.start} cycle={c} scale={scale} />)}</ul>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Noted noted={data.noted} />
        <FlowByDay days={data.flowByDay} />
      </div>
      {data.doctor && <p className="mt-4 rounded-xl bg-muted px-3.5 py-2.5 text-sm">{tr(DOCTOR_LINES[data.doctor])}</p>}
      <p className="mt-4 text-[13px] text-muted-foreground">{tr("A record of what you logged, not medical advice. Loop never shows fertile days, so don’t use it to plan or avoid a pregnancy.")}</p>
    </Card>
  );
}
