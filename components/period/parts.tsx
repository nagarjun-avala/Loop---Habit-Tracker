"use client";

import * as React from "react";
import { CalendarHeart, ChevronLeft, ChevronRight, CircleDot, Droplet, Droplets, LockKeyhole } from "lucide-react";
import { formatShortDate, monthGrid, shiftMonth, weekdayLabels } from "@/lib/calendar";
import { formatMonth } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { FLOW_KEYS, FLOWS, noteOn, periodOn, PRIVATE_LINE, SYMPTOM_KEYS, SYMPTOMS, type Flow, type PeriodOverview, type Symptom } from "@/lib/period";
import { cn } from "@/lib/utils";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const picked = "border-pink-400 bg-pink-100 font-semibold text-pink-800 dark:bg-pink-950 dark:text-pink-200";

export function PeriodIcon() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200">
      <CalendarHeart className="h-[18px] w-[18px]" aria-hidden />
    </span>
  );
}

export function PrivateLine() {
  return (
    <p className="flex items-start gap-1.5 text-[13px] text-muted-foreground">
      <LockKeyhole className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
      {tr(PRIVATE_LINE)}
    </p>
  );
}

const FLOW_ICONS = { spots: CircleDot, light: Droplet, medium: Droplet, heavy: Droplets } as const;

/** Tapping the picked one again clears it. */
export function FlowPicker({ label, value, onPick }: { label: string; value: Flow | null; onPick: (flow: Flow | null) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden className="mb-2 text-sm font-semibold">{label}</p>
      <div className="grid grid-cols-4 gap-2">
        {FLOW_KEYS.map((f) => {
          const Icon = FLOW_ICONS[f];
          const on = value === f;
          return (
            <button key={f} type="button" aria-pressed={on} onClick={() => onPick(on ? null : f)}
              className={cn("flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[13px] transition-colors", focus, on ? picked : "text-muted-foreground hover:bg-muted")}>
              <Icon className={cn(f === "light" ? "h-4 w-4" : "h-5 w-5", f === "medium" && "fill-current")} aria-hidden />
              {tr(FLOWS[f])}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SymptomChips({ label, value, onChange }: { label: string; value: Symptom[]; onChange: (next: Symptom[]) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden className="mb-2 text-sm font-semibold">{label} <span className="font-normal text-muted-foreground">{tr("Optional")}</span></p>
      <div className="flex flex-wrap gap-2">
        {SYMPTOM_KEYS.map((s) => {
          const on = value.includes(s);
          return (
            <button key={s} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== s) : [...value, s])}
              className={cn("min-h-10 rounded-full border px-3.5 text-sm transition-colors", focus, on ? picked : "text-muted-foreground hover:bg-muted")}>
              {tr(SYMPTOMS[s])}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A month with period days filled and the days the next one is likely to start dashed. Tapping a day opens it. */
export function PeriodCalendar({ data, weekStartsOn, selected, onSelect }: { data: PeriodOverview; weekStartsOn: number; selected: string; onSelect: (date: string) => void }) {
  const { today, earliest, next } = data;
  const [month, setMonth] = React.useState(selected.slice(0, 7));
  const lastMonth = (next && next.to > today ? next.to : today).slice(0, 7);
  const arrow = cn("flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted disabled:opacity-35", focus);
  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" aria-label={tr("Previous month")} disabled={month <= earliest.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, -1))} className={arrow}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
        <p className="text-sm font-semibold" aria-live="polite">{formatMonth(month)}</p>
        <button type="button" aria-label={tr("Next month")} disabled={month >= lastMonth} onClick={() => setMonth(shiftMonth(month, 1))} className={arrow}><ChevronRight className="h-4 w-4" aria-hidden /></button>
      </div>
      <div aria-hidden className="mt-1 grid grid-cols-7 text-center text-xs text-muted-foreground">
        {weekdayLabels(weekStartsOn).map((d) => <span key={d}>{d}</span>)}
      </div>
      <div role="group" aria-label={tr("Period calendar")} className="mt-1 grid grid-cols-7">
        {monthGrid(month, weekStartsOn).map((d, i) => {
          if (!d) return <span key={`blank-${i}`} />;
          const on = periodOn(data.periods, d);
          const likely = !on && d >= today && next !== null && next.from <= d && d <= next.to;
          const n = noteOn(data.days, d);
          const noted = n.symptoms.length > 0 || !!n.note || !!n.flow;
          const said = [formatShortDate(d), d === today && tr("Today"), on && tr("Period day"), likely && tr("Likely to start"), n.flow && tr(FLOWS[n.flow]), noted && !n.flow && tr("Something noted")].filter(Boolean).join(", ");
          return (
            <button key={d} type="button" aria-label={said} aria-pressed={d === selected} disabled={d > today || d < earliest} onClick={() => onSelect(d)}
              className={cn("group flex h-10 items-center justify-center rounded-full sm:h-9", focus)}>
              <span className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-full text-[13px] tabular-nums",
                on ? "bg-pink-300 font-semibold text-pink-900" : likely ? "border-[1.5px] border-dashed border-pink-400 font-medium text-pink-800 dark:text-pink-200" : d > today || d < earliest ? "text-muted-foreground" : "group-hover:bg-muted",
                d === today && !on && "bg-foreground font-semibold text-background group-hover:bg-foreground",
                d === selected && (d !== today || on) && "ring-2 ring-foreground ring-offset-2 ring-offset-card"
              )}>
                {Number(d.slice(8))}
                {noted && !on && <span className={cn("absolute bottom-0.5 h-1 w-1 rounded-full", d === today ? "bg-background" : "bg-pink-400")} />}
              </span>
            </button>
          );
        })}
      </div>
      <p aria-hidden className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-pink-300" />{tr("Period")}</span>
        {next && next.to >= today && <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-dashed border-pink-400" />{tr("Likely to start")}</span>}
      </p>
    </div>
  );
}
