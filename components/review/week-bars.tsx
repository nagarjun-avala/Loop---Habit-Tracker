import { formatWeekdayLong, formatWeekdayShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

interface WeekBarsProps {
  label: string;
  days: string[];
  values: (number | null)[];
  /** The value as read out ("7h 10m"), and short enough to sit under a bar ("7:10"). */
  full: (v: number) => string;
  short: (v: number) => string;
  /** A dashed line, when every day had the same goal. */
  goal?: number | null;
  colour: (i: number) => string;
  /** Leave the figures under the bars out on phones, where wide ones don't fit. */
  wideOnly?: boolean;
}

/** Seven bars, one a day, with the day and its figure underneath. */
export function WeekBars({ label, days, values, full, short, goal, colour, wideOnly }: WeekBarsProps) {
  const max = Math.max(1, goal ?? 0, ...values.map((v) => v ?? 0)) * 1.05;
  return (
    <div className="relative mt-5">
      <ol aria-label={label} className="flex gap-1.5 md:gap-2">
        {days.map((d, i) => {
          const v = values[i] ?? null;
          return (
            <li key={d} className="min-w-0 flex-1 text-center">
              <span className="sr-only">{`${formatWeekdayLong(d)}: ${v === null ? tr("nothing logged") : full(v)}`}</span>
              <span aria-hidden className="flex h-28 items-end">
                <span className={cn("block w-full rounded-t-md", v ? colour(i) : "bg-track")} style={{ height: v ? `max(3px, ${(v / max) * 100}%)` : "3px" }} />
              </span>
              <span aria-hidden className="mt-1.5 block text-xs text-muted-foreground">{formatWeekdayShort(d)}</span>
              <span aria-hidden className={cn("block whitespace-nowrap text-xs font-semibold", wideOnly && "hidden sm:block")}>{v === null ? "–" : short(v)}</span>
            </li>
          );
        })}
      </ol>
      {goal ? <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 block h-28"><span className="absolute inset-x-0 border-t-2 border-dashed border-foreground opacity-50" style={{ bottom: `${(goal / max) * 100}%` }} /></span> : null}
    </div>
  );
}
