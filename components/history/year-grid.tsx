import type { DayStatus, HabitHistory } from "@/lib/api-types";
import { formatMonth, formatMonthShort, monthGrid } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { STATUS_CLASS } from "./day-status";
import { tr } from "@/lib/i18n";

interface YearGridProps {
  months: HabitHistory["months"];
  days: HabitHistory["days"];
  weekStartsOn: number;
  onPickMonth: (month: string) => void;
}

/** Twelve small month grids with each month's rate. Picking one opens it in the month view. */
export function YearGrid({ months, days, weekStartsOn, onPickMonth }: YearGridProps) {
  const statusOf = new Map(days.map((d) => [d.date, d.status]));
  return (
    <ol className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
      {months.map((m) => (
        <li key={m.month}>
          <button
            type="button"
            onClick={() => onPickMonth(m.month)}
            aria-label={m.rate === null ? tr("{month}: nothing expected. Open month", { month: formatMonth(m.month) }) : tr("{month}: {rate}%, {done} of {total} days done. Open month", { month: formatMonth(m.month), rate: m.rate, done: m.done, total: m.expected })}
            className="w-full rounded-lg p-1 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="mb-1.5 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{formatMonthShort(m.month)}</span>
              <span className="text-muted-foreground">{m.rate === null ? "–" : `${m.rate}%`}</span>
            </span>
            <span className="grid grid-cols-7 gap-[3px]" aria-hidden>
              {monthGrid(m.month, weekStartsOn).map((date, i) => {
                const status: DayStatus = date ? (statusOf.get(date) ?? "none") : "none";
                return <span key={date ?? `b-${i}`} data-status={date ? status : undefined} className={cn("aspect-square rounded-[3px]", !date ? "invisible" : status === "none" || status === "future" ? "bg-muted" : STATUS_CLASS[status])} />;
              })}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
