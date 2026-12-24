import Link from "next/link";
import { Check } from "lucide-react";
import { formatWeekdayLong, formatWeekdayNarrow, formatWeekdayShort } from "@/lib/format";
import type { ReviewHabits } from "@/lib/review";
import { tr } from "@/lib/i18n";

const CELL = "inline-flex h-5 w-5 items-center justify-center rounded-full align-middle sm:h-6 sm:w-6";

function Cell({ state }: { state: "done" | "missed" | null }) {
  if (state === "done") {
    return <><span aria-hidden className={`${CELL} bg-primary text-primary-foreground`}><Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={3} /></span><span className="sr-only">{tr("Done")}</span></>;
  }
  if (state === "missed") return <><span aria-hidden className={`${CELL} border-2 border-check`} /><span className="sr-only">{tr("Missed")}</span></>;
  return <><span aria-hidden className={CELL}><span className="h-1 w-1 rounded-full bg-dot" /></span><span className="sr-only">{tr("Didn’t count")}</span></>;
}

/** Every habit's week at a glance: a tick, an empty ring for a miss, and a small dot for a day that didn't count. */
export function HabitGrid({ days, rows }: { days: string[]; rows: ReviewHabits["rows"] }) {
  return (
    <table className="mt-4 w-full table-fixed text-[15px]">
      <colgroup>
        <col />
        {days.map((d) => <col key={d} className="w-[24px] sm:w-11 lg:max-xl:w-9" />)}
        <col className="w-9 sm:w-14" />
      </colgroup>
      <thead>
        <tr className="text-xs text-muted-foreground sm:text-[13px]">
          <th className="text-left font-normal"><span className="sr-only">{tr("Habit")}</span></th>
          {days.map((d) => (
            <th key={d} scope="col" className="pb-1.5 text-center font-normal">
              <span className="sr-only">{formatWeekdayLong(d)}</span>
              <span aria-hidden className="sm:hidden">{formatWeekdayNarrow(d)}</span>
              <span aria-hidden className="hidden sm:inline">{formatWeekdayShort(d)}</span>
            </th>
          ))}
          <th className="text-right font-normal"><span className="sr-only">{tr("Days done")}</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <th scope="row" className="py-1.5 pr-2 text-left font-normal leading-snug">
              <Link href={`/habits/${r.id}`} className="line-clamp-2 break-words rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{r.name}</Link>
            </th>
            {r.days.map((s, i) => <td key={days[i]} className="py-1.5 text-center"><Cell state={s} /></td>)}
            <td className="py-1.5 text-right text-sm font-semibold">{r.done}/{r.counted}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
