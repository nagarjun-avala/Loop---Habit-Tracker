import type { DayStatus, HabitHistory } from "@/lib/api-types";
import { goalText } from "@/lib/schedule";
import { formatLongDate, monthGrid, weekdayLabels } from "@/lib/calendar";
import type { Habit } from "@/lib/types";
import { formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BREAK_STATUS_LABEL, STATUS_CLASS, STATUS_LABEL } from "./day-status";
import { midSentence, tr } from "@/lib/i18n";

interface MonthCalendarProps {
  month: string;
  days: HabitHistory["days"];
  weekStartsOn: number;
  goal: Habit["goal"];
  today: string;
  /** a habit to break: days read as clean or slipped */
  breaking?: boolean;
}

/** One month, each day coloured by what happened. Count habits show how far each day got. */
export function MonthCalendar({ month, days, weekStartsOn, goal, today, breaking }: MonthCalendarProps) {
  const labels = breaking ? BREAK_STATUS_LABEL : STATUS_LABEL;
  const byDate = new Map(days.map((d) => [d.date, d]));
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden>
        {weekdayLabels(weekStartsOn).map((l) => <span key={l}>{l}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1" aria-label={tr("Days in {month}", { month: formatMonth(month) })}>
        {monthGrid(month, weekStartsOn).map((date, i) => {
          if (!date) return <li key={`blank-${i}`} aria-hidden />;
          const day = byDate.get(date);
          const status: DayStatus = day?.status ?? "none";
          const amount = goal && day?.amount ? `${day.amount}/${goal.target}` : null;
          return (
            <li
              key={date}
              data-status={status}
              aria-label={`${formatLongDate(date)}: ${midSentence(tr(labels[status]))}${amount ? `, ${goal ? goalText({ ...goal, target: amount }) : amount}` : ""}`}
              className={cn(
                "flex h-11 flex-col items-center justify-center rounded-xl text-sm md:h-14",
                STATUS_CLASS[status],
                date === today && status !== "pending" && "ring-2 ring-foreground ring-offset-1 ring-offset-card"
              )}
            >
              <span aria-hidden>{Number(date.slice(8))}</span>
              {amount && status !== "done" && <span aria-hidden className="text-[10px] leading-none opacity-80">{amount}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
