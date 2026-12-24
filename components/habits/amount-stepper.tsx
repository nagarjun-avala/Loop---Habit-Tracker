import { goalText } from "@/lib/schedule";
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

/** − 3 / 8 + for a count habit. The check box next to it still fills or empties it in one tap. */
export function AmountStepper({ name, goal, amount, onChange, className }: AmountStepperProps) {
  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
      <button type="button" className={STEP_BUTTON} aria-label={tr("One less for {name}", { name })} disabled={amount <= 0} onClick={() => onChange(amount - 1)}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <span className="min-w-[3.5rem] text-center text-sm font-semibold tabular-nums" aria-live="polite" aria-label={tr("{amount} of {goal}", { amount, goal: goalText(goal) })}>
        {amount} / {goal.target}
      </span>
      <button type="button" className={STEP_BUTTON} aria-label={tr("One more for {name}", { name })} disabled={amount >= 10_000} onClick={() => onChange(amount + 1)}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
