"use client";

import { Minus, Plus } from "lucide-react";
import { MAX_TIMED_MINUTES, MINUTE_CHOICES } from "@/lib/habit-timer";
import { tr, trn } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STEP_BUTTON =
  "flex h-10 w-10 items-center justify-center rounded-full border bg-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

/** A timed habit's goal: usual lengths in one tap, any other typed or stepped to. */
export function MinutesPicker({ value, error, onChange }: { value: string; error?: string; onChange: (minutes: string) => void }) {
  const minutes = Number(value) || 0;
  // 20 → 25 → 30, but 7 → 10 and 3 → 4: small goals go by single minutes
  const step = (by: 1 | -1) => {
    const size = minutes < 5 || (by < 0 && minutes === 5) ? 1 : 5;
    const next = by > 0 ? Math.floor(minutes / size) * size + size : Math.ceil(minutes / size) * size - size;
    onChange(String(Math.min(MAX_TIMED_MINUTES, Math.max(1, next))));
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="habit-minutes" className="text-sm font-semibold">{tr("Minutes a day")}</label>
        <div className="flex items-center gap-2">
          <button type="button" className={STEP_BUTTON} aria-label={tr("Fewer minutes")} disabled={minutes <= 1} onClick={() => step(-1)}>
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <input
            id="habit-minutes"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={value}
            aria-invalid={!!error}
            aria-describedby={error ? "habit-minutes-error" : undefined}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => /^\d*$/.test(e.target.value) && onChange(e.target.value)}
            className="h-10 w-16 rounded-xl border border-input bg-card text-center text-base font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button type="button" className={STEP_BUTTON} aria-label={tr("More minutes")} disabled={minutes >= MAX_TIMED_MINUTES} onClick={() => step(1)}>
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {MINUTE_CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === minutes}
            aria-label={trn(n, "{n} minute", "{n} minutes")}
            onClick={() => onChange(String(n))}
            className={cn(
              "min-h-10 rounded-full border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              n === minutes ? "border-success bg-accent font-semibold text-success" : "bg-card hover:bg-muted"
            )}
          >
            {n}
          </button>
        ))}
      </div>
      {error && <p id="habit-minutes-error" role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <p className="text-sm text-muted-foreground">{tr("Press Start on Today. Loop ticks the habit when the time is up.")}</p>
    </div>
  );
}
