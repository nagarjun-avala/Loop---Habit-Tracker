"use client";

import * as React from "react";
import { goalText } from "@/lib/schedule";
import { notify } from "@/lib/notify";
import { Minus, Plus } from "lucide-react";
import type { Goal } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

interface AmountStepperProps {
  name: string;
  goal: Goal;
  amount: number;
  onChange: (amount: number) => void;
  className?: string;
}

const STEP_BUTTON =
  "flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

/** The most one day can hold; the API refuses more. */
const MAX_AMOUNT = 10_000;
const DAY_MINUTES = 1440;

/**
 * How far a count or timed habit got, as a text box, so a big amount can be typed. It is saved on Enter or on leaving the box, and
 * Escape puts the old one back.
 */
export function AmountInput({ name, goal, amount, onChange }: Omit<AmountStepperProps, "className">) {
  // what is being typed, or null when nothing is: then the box follows the saved amount
  const [draft, setDraft] = React.useState<string | null>(null);

  const type = (text: string) => {
    const digits = text.replace(/[,\s]/g, ""); // "1,000" can be pasted
    if (/^\d*$/.test(digits)) setDraft(digits);
  };

  const save = () => {
    setDraft(null);
    if (!draft) return; // untouched, or emptied: keep the saved amount
    const typed = Number(draft);
    if (goal.timed && typed > DAY_MINUTES) return notify(tr("A day has at most {n} minutes.", { n: DAY_MINUTES }));
    if (typed > MAX_AMOUNT) return notify(tr("Enter a whole number from 0 to 10,000."));
    if (typed !== amount) onChange(typed);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      enterKeyHint="done"
      autoComplete="off"
      aria-label={goal.timed ? tr("Minutes for {name}", { name }) : tr("Amount for {name}", { name })}
      value={draft ?? String(amount)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => type(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        else if (e.key === "Escape") setDraft(null);
      }}
      // room for the longest number this habit is likely to need, and at least two digits
      style={{ width: `calc(${Math.max(2, String(goal.target).length, String(amount).length)}ch + 1.25rem)` }}
      className="h-9 rounded-lg border border-input bg-card text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}

/** − 3 / 8 + for a count habit. The check box next to it still fills or empties it in one tap. */
export function AmountStepper({ name, goal, amount, onChange, className }: AmountStepperProps) {
  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
      <button type="button" className={STEP_BUTTON} aria-label={tr("One less for {name}", { name })} disabled={amount <= 0} onClick={() => onChange(amount - 1)}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
        <AmountInput name={name} goal={goal} amount={amount} onChange={onChange} />
        <span aria-hidden className="whitespace-nowrap">/ {goal.timed ? goalText(goal) : goal.target}</span>
        <span className="sr-only" aria-live="polite">{tr("{amount} of {goal}", { amount, goal: goalText(goal) })}</span>
      </div>
      <button type="button" className={STEP_BUTTON} aria-label={tr("One more for {name}", { name })} disabled={amount >= MAX_AMOUNT} onClick={() => onChange(amount + 1)}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
