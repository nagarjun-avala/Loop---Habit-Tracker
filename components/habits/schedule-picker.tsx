"use client";

import { Minus, Plus } from "lucide-react";
import { RepeatFields, ruleForUnit } from "@/components/repeat/repeat-fields";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { dayName, orderedDays, WEEKDAYS, WEEKEND } from "@/lib/schedule";
import type { Schedule } from "@/lib/types";
import { cn } from "@/lib/utils";
import { msgs, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

const MODES = msgs("Every day", "Some days", "Per week", "Custom");
type Mode = (typeof MODES)[number];

const modeOf = (s: Schedule): Mode => (s.type === "daily" ? "Every day" : s.type === "days" ? "Some days" : s.type === "weekly" ? "Per week" : "Custom");

interface SchedulePickerProps {
  value: Schedule;
  onChange: (value: Schedule) => void;
  weekStartsOn: number;
  /** Today, where a new custom schedule starts. */
  today: string;
}

/** Choose how often a habit is expected: every day, certain weekdays, N times a week, or a custom repeat (every 2 weeks, monthly...). */
export function SchedulePicker({ value, onChange, weekStartsOn, today }: SchedulePickerProps) {
  const setMode = (mode: Mode) => {
    if (mode === modeOf(value)) return;
    if (mode === "Custom") return onChange({ type: "custom", repeat: ruleForUnit("week", 2, today) });
    onChange(mode === "Every day" ? { type: "daily" } : mode === "Some days" ? { type: "days", days: WEEKDAYS } : { type: "weekly", times: 3 });
  };

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl label={tr("How often")} value={modeOf(value)} options={MODES} onChange={setMode} />

      {value.type === "days" && (
        <div className="flex flex-col gap-2">
          <div role="group" aria-label={tr("Days of the week")} className="grid grid-cols-7 gap-1">
            {orderedDays(weekStartsOn).map((d) => {
              const on = value.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on && value.days.length === 1) return; // at least one day
                    onChange({ type: "days", days: on ? value.days.filter((x) => x !== d) : [...value.days, d] });
                  }}
                  className={cn(
                    "min-h-10 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-transparent bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"
                  )}
                >
                  {dayName(d)}
                </button>
              );
            })}
          </div>
          <div className="flex gap-3 text-sm">
            <button type="button" className="font-semibold text-success underline-offset-4 hover:underline" onClick={() => onChange({ type: "days", days: WEEKDAYS })}>{tr("Weekdays")}</button>
            <button type="button" className="font-semibold text-success underline-offset-4 hover:underline" onClick={() => onChange({ type: "days", days: WEEKEND })}>{tr("Weekends")}</button>
          </div>
        </div>
      )}

      {value.type === "custom" && (
        <RepeatFields
          idPrefix="habit-repeat"
          value={value.repeat}
          onChange={(repeat) => onChange({ type: "custom", repeat })}
          weekStartsOn={weekStartsOn}
          showStart
          from={today}
          note={tr("Only these days count. Days in between never break the streak.")}
        />
      )}

      {value.type === "weekly" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="icon" aria-label={tr("Fewer times a week")} disabled={value.times <= 1} onClick={() => onChange({ type: "weekly", times: value.times - 1 })}>
              <Minus className="h-4 w-4" aria-hidden />
            </Button>
            <p className="flex-1 text-center text-[15px]" aria-live="polite">
              {trx(value.times === 1 ? tr("<n>{n}</n> time a week") : tr("<n>{n}</n> times a week"), { n: (s) => <span className="font-display text-2xl font-semibold">{s}</span> }, { n: value.times })}
            </p>
            <Button type="button" variant="outline" size="icon" aria-label={tr("More times a week")} disabled={value.times >= 6} onClick={() => onChange({ type: "weekly", times: value.times + 1 })}>
              <Plus className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{tr("Any days you like. It only becomes a to-do when you’re running out of days to reach it.")}</p>
        </div>
      )}
    </div>
  );
}
