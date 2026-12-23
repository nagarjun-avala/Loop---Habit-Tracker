import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { describeSchedule, streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { HabitBadge } from "@/components/habits/habit-badge";
import { tr, trSpan } from "@/lib/i18n";

/** `rate`: the share of the range's days that counted (expected or done) that were done, from the server. */
export function HabitRateRow({ habit, rate, days }: { habit: Habit; rate: number | null; days: number }) {
  const detail = [habit.streak > 0 ? streakLabel(habit) : tr("No streak yet"), habit.schedule.type === "daily" ? null : describeSchedule(habit.schedule)];

  return (
    <li className="flex items-center gap-4 border-b border-muted py-3 last:border-0">
      <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} className="-mr-1" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-medium">
          <Link href={`/habits/${habit.id}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {habit.name}
          </Link>
        </p>
        <p className="truncate text-sm text-muted-foreground">{detail.filter(Boolean).join(" · ")}</p>
      </div>
      <Progress value={rate ?? 0} label={trSpan(days, "{name} completion, last year", "{name} completion, last {days} days", { name: habit.name })} className="hidden w-32 sm:block md:w-48" />
      <p className="w-12 text-right text-sm font-semibold text-success">{rate === null ? "–" : `${rate}%`}</p>
    </li>
  );
}
