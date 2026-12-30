import { Smile } from "lucide-react";
import { HabitBadge } from "@/components/habits/habit-badge";
import { formatNumber } from "@/lib/format";
import { msg, tr } from "@/lib/i18n";

/** Example averages on the mood scale (1 Awful to 5 Great), on days the habit was missed and done. */
const ROWS = [
  { name: msg("Push-ups"), icon: "dumbbell", color: "green", missed: 3.3, done: 4 },
  { name: msg("No screens after 10 PM"), icon: "phone-off", color: "pink", missed: 3.2, done: 3.9 },
  { name: msg("Walk after lunch"), icon: "footprints", color: "blue", missed: 3.5, done: 3.9 },
] as const;
/** Where a mood stands on the line, which runs from Low (2) to Great (5). */
const at = (mood: number) => `${((mood - 2) / 3) * 100}%`;

/** The "Habits and mood" card from Analytics, with example numbers. */
export function MoodExample() {
  return (
    <figure className="min-w-0 rounded-3xl border bg-card p-5 sm:p-7">
      <figcaption className="flex flex-wrap items-center gap-x-2 font-semibold">
        <Smile className="h-5 w-5 text-rose-600 dark:text-rose-300" aria-hidden />
        {tr("Habits and mood")}
        <span className="text-sm font-normal text-muted-foreground">{tr("Example")}</span>
      </figcaption>
      <div aria-hidden className="mt-4 flex justify-between pr-[3.25rem] text-xs text-muted-foreground sm:pl-[12.5rem]">
        {[tr("Low"), tr("Okay"), tr("Good"), tr("Great")].map((l) => <span key={l}>{l}</span>)}
      </div>
      <ul>
        {ROWS.map((r) => (
          <li key={r.name} className="flex flex-wrap items-center gap-3 border-b border-muted py-4 last:border-0">
            <span className="flex w-full items-center gap-3 sm:w-[11.75rem]">
              <HabitBadge name={tr(r.name)} icon={r.icon} color={r.color} size="sm" />
              <span className="min-w-0 text-[15px] font-medium">{tr(r.name)}</span>
            </span>
            <span aria-hidden className="relative h-0.5 flex-1 bg-track">
              <span className="absolute h-0.5 bg-rose-300 dark:bg-rose-400/60" style={{ left: at(r.missed), right: `calc(100% - ${at(r.done)})` }} />
              <span className="absolute -top-[5px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-check bg-card" style={{ left: at(r.missed) }} />
              <span className="absolute -top-[5px] h-3 w-3 -translate-x-1/2 rounded-full bg-rose-600 dark:bg-rose-400" style={{ left: at(r.done) }} />
            </span>
            <span className="w-10 text-right text-sm font-semibold">+{formatNumber(r.done - r.missed, { maximumFractionDigits: 1 })}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-5 text-sm text-muted-foreground">
        <span><span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-rose-600 dark:bg-rose-400" />{tr("Days done")}</span>
        <span><span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border-2 border-check" />{tr("Days missed")}</span>
      </p>
    </figure>
  );
}
