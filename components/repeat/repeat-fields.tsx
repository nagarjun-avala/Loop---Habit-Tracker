"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatShortDate } from "@/lib/calendar";
import { dayName, orderedDays } from "@/lib/schedule";
import { describeRepeat, MAX_EVERY, NTH_LABELS, upcoming, type MonthlyOn, type RepeatRule, type RepeatUnit } from "@/lib/repeat";
import { cn } from "@/lib/utils";
import { msgs, tr } from "@/lib/i18n";
import { weekdayName } from "@/lib/format";

const UNIT_LABELS: Record<RepeatUnit, [string, string]> = {
  day: [...msgs("Day", "Days")],
  week: [...msgs("Week", "Weeks")],
  month: [...msgs("Month", "Months")],
  year: [...msgs("Year", "Years")],
};
const UNITS: RepeatUnit[] = ["day", "week", "month", "year"];

const dayOf = (date: string) => Number(date.slice(8, 10));
const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
/** Which week of its month a day falls in, 1-4, or -1 for the last (a 29th-31st). */
const nthOf = (date: string) => Math.min(4, Math.ceil(dayOf(date) / 7)) as 1 | 2 | 3 | 4;

/** A rule switched to another unit keeps its number and start, and picks sensible days from the start date. */
export function ruleForUnit(unit: RepeatUnit, every: number, start: string): RepeatRule {
  if (unit === "week") return { unit, every, start, weekdays: [weekdayOf(start)] };
  if (unit === "month") return { unit, every, start, monthly: { kind: "days", days: [dayOf(start)] } };
  return { unit, every, start };
}

const chip = (on: boolean) =>
  cn(
    "rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on ? "border-transparent bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"
  );

const selectClass = "h-10 rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface RepeatFieldsProps {
  value: RepeatRule;
  onChange: (rule: RepeatRule) => void;
  weekStartsOn: number;
  /** Habits pick the day the rule starts from (tasks start on their date). */
  showStart?: boolean;
  /** Text after the rule in the summary, e.g. how the streak counts. */
  note?: string;
  /** Names the controls apart when two editors could share a page. */
  idPrefix?: string;
  /** The summary's "Next" dates start here (today), or at the rule's start if that is later. */
  from?: string;
}

/** Edits a repeat rule: every N days, weeks (on weekdays), months (days, nth weekday or last day) or years, with a plain-words summary. */
export function RepeatFields({ value, onChange, weekStartsOn, showStart, note, idPrefix = "repeat", from }: RepeatFieldsProps) {
  const [everyText, setEveryText] = React.useState(String(value.every));
  React.useEffect(() => setEveryText(String(value.every)), [value.every]);

  const plural = value.every !== 1;
  const unitLabels = UNITS.map((u) => UNIT_LABELS[u][plural ? 1 : 0]);
  const unitLabel = UNIT_LABELS[value.unit][plural ? 1 : 0];
  const monthly: MonthlyOn = value.monthly ?? { kind: "days", days: [dayOf(value.start)] };
  const next = upcoming(value, from && from > value.start ? from : value.start, 3, weekStartsOn);

  const setEvery = (text: string) => {
    setEveryText(text);
    const n = Number(text);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_EVERY) onChange({ ...value, every: n });
  };

  const setStart = (start: string) => {
    if (!start) return;
    // a yearly rule's day comes from its start, so moving the start moves it; the others keep the days picked
    onChange({ ...value, start });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-every`} className="text-sm font-semibold">{tr("Every")}</label>
        <div className="flex items-center gap-2 [&:lang(te)]:flex-wrap">
          <Input
            id={`${idPrefix}-every`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_EVERY}
            className="w-20 shrink-0"
            value={everyText}
            onChange={(e) => setEvery(e.target.value)}
            onBlur={() => setEveryText(String(value.every))}
          />
          <SegmentedControl
            label={tr("Repeat unit")}
            className="flex-1"
            value={unitLabel}
            options={unitLabels}
            onChange={(label) => {
              const unit = UNITS[unitLabels.indexOf(label)]!;
              if (unit !== value.unit) onChange(ruleForUnit(unit, value.every, value.start));
            }}
          />
        </div>
      </div>

      {value.unit === "week" && (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold">{tr("On")}</p>
          <div role="group" aria-label={tr("Days of the week")} className="grid grid-cols-7 gap-1">
            {orderedDays(weekStartsOn).map((d) => {
              const days = value.weekdays ?? [weekdayOf(value.start)];
              const on = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  className={cn("min-h-10", chip(on))}
                  onClick={() => {
                    if (on && days.length === 1) return; // at least one day
                    onChange({ ...value, weekdays: on ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b) });
                  }}
                >
                  {dayName(d)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value.unit === "month" && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">{tr("On")}</legend>
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="radio" name={`${idPrefix}-monthly`} aria-label={tr("Days of the month")} className="h-4 w-4 accent-[var(--primary)]" checked={monthly.kind === "days"}
              onChange={() => onChange({ ...value, monthly: { kind: "days", days: [dayOf(value.start)] } })} />
            {tr("Days of the month")}
          </label>
          {monthly.kind === "days" && (
            <div role="group" aria-label={tr("Days of the month")} className="ml-6 grid grid-cols-7 gap-1">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                const on = monthly.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={tr("Day {d}", { d })}
                    className={cn("min-h-8 tabular-nums", chip(on))}
                    onClick={() => {
                      if (on && monthly.days.length === 1) return;
                      onChange({ ...value, monthly: { kind: "days", days: on ? monthly.days.filter((x) => x !== d) : [...monthly.days, d].sort((a, b) => a - b) } });
                    }}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          )}
          <label className="flex flex-wrap items-center gap-2.5 text-[15px]">
            <input type="radio" name={`${idPrefix}-monthly`} aria-label={tr("A weekday of the month")} className="h-4 w-4 accent-[var(--primary)]" checked={monthly.kind === "weekday"}
              onChange={() => onChange({ ...value, monthly: { kind: "weekday", nth: nthOf(value.start), weekday: weekdayOf(value.start) } })} />
            {tr("The")}
            <select aria-label={tr("Which week")} className={selectClass} disabled={monthly.kind !== "weekday"}
              value={monthly.kind === "weekday" ? monthly.nth : nthOf(value.start)}
              onChange={(e) => monthly.kind === "weekday" && onChange({ ...value, monthly: { ...monthly, nth: Number(e.target.value) } })}>
              {NTH_LABELS.map((n) => <option key={n.value} value={n.value}>{tr(n.label)}</option>)}
            </select>
            <select aria-label={tr("Weekday")} className={selectClass} disabled={monthly.kind !== "weekday"}
              value={monthly.kind === "weekday" ? monthly.weekday : weekdayOf(value.start)}
              onChange={(e) => monthly.kind === "weekday" && onChange({ ...value, monthly: { ...monthly, weekday: Number(e.target.value) } })}>
              {orderedDays(weekStartsOn).map((d) => <option key={d} value={d}>{weekdayName(d)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="radio" name={`${idPrefix}-monthly`} aria-label={tr("The last day of the month")} className="h-4 w-4 accent-[var(--primary)]" checked={monthly.kind === "last"}
              onChange={() => onChange({ ...value, monthly: { kind: "last" } })} />
            {tr("The last day of the month")}
          </label>
        </fieldset>
      )}

      {showStart && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-start`} className="text-sm font-semibold">{value.unit === "year" ? tr("Starting (and the day each year)") : tr("Starting")}</label>
          <Input id={`${idPrefix}-start`} type="date" value={value.start} onChange={(e) => setStart(e.target.value)} />
        </div>
      )}

      <p className="rounded-xl bg-accent px-3.5 py-3 text-sm text-accent-foreground" aria-live="polite" data-testid="repeat-summary">
        <span className="font-semibold text-foreground">{describeRepeat(value)}.</span>
        {note ? ` ${note}` : ""}
        {next.length > 0 && ` ${tr("Next: {dates}.", { dates: next.map(formatShortDate).join(", ") })}`}
      </p>
    </div>
  );
}
