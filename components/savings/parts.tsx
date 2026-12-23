"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { HABIT_COLORS, type HabitColor } from "@/lib/habit-look";
import { GOAL_ICONS, PACE_LABEL, type GoalIcon, type Pace } from "@/lib/savings";
import { cn } from "@/lib/utils";
import { msg, tr } from "@/lib/i18n";

const SIZES = { sm: ["h-7 w-7 rounded-lg", "h-3.5 w-3.5"], md: ["h-10 w-10 rounded-xl", "h-5 w-5"], lg: ["h-14 w-14 rounded-2xl", "h-6 w-6"] } as const;

export function GoalBadge({ icon, color, size = "md" }: { icon: GoalIcon; color: HabitColor; size?: keyof typeof SIZES }) {
  const { Icon } = GOAL_ICONS[icon] ?? GOAL_ICONS["piggy-bank"];
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", SIZES[size][0], (HABIT_COLORS[color] ?? HABIT_COLORS.green).badge)}>
      <Icon className={SIZES[size][1]} />
    </span>
  );
}

export function GoalBar({ name, percent, pace, className }: { name: string; percent: number; pace: Pace; className?: string }) {
  return (
    <div className={cn("h-2.5 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-label={tr("{name}: saved", { name })} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", pace === "behind" || pace === "late" ? "bg-amber-500" : "bg-primary dark:bg-success")} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function PaceChip({ pace }: { pace: Pace }) {
  const label = PACE_LABEL[pace];
  if (!label) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold", pace === "behind" || pace === "late" ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300" : "bg-accent text-success")}>
      {pace === "reached" && <Check className="h-3.5 w-3.5" aria-hidden />}
      {tr(label)}
    </span>
  );
}

/** Month | Goals, at the top of both Money views. */
export function MoneyTabs({ active, className }: { active: "month" | "goals"; className?: string }) {
  return (
    <nav aria-label={tr("Money")} className={cn("grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 text-sm", className)}>
      {([["month", "/money", msg("Month")], ["goals", "/money/goals", msg("Goals")]] as const).map(([key, href, label]) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? "page" : undefined}
          className={cn("flex min-h-9 items-center justify-center rounded-lg px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active === key ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {tr(label)}
        </Link>
      ))}
    </nav>
  );
}

/** The big amount box shared by the goal dialogs. */
export function AmountBox({ id, symbol, value, onChange, autoFocus }: { id: string; symbol: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex h-16 items-center gap-2 rounded-2xl border-2 border-primary px-4 focus-within:ring-2 focus-within:ring-ring">
      <span className="font-display text-2xl text-muted-foreground" aria-hidden>{symbol}</span>
      <input
        id={id}
        autoFocus={autoFocus}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0 bg-transparent font-display text-[32px] font-bold outline-none placeholder:text-muted-foreground/50"
      />
    </div>
  );
}

export const selectClass = "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
