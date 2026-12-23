import { cn } from "@/lib/utils";
import { weekdayShort } from "@/lib/format";
import { tr } from "@/lib/i18n";

const LEVEL_CLASS = [
  "bg-dot",
  "bg-[color-mix(in_srgb,var(--success)_30%,var(--dot-empty))]",
  "bg-[color-mix(in_srgb,var(--success)_55%,var(--dot-empty))]",
  "bg-[color-mix(in_srgb,var(--success)_80%,var(--dot-empty))]",
  "bg-success",
];

const DAY_LABELS = [1, null, 3, null, 5, null, null];

/** `levels` is 0-4 per day, oldest first, grouped in columns of 7. The squares grow to fill the card (up to a sensible size). */
export function Heatmap({ levels }: { levels: number[] }) {
  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="flex gap-2">
        {/* same row gap as the squares, and stretched to the same height, so each label lines up with its row */}
        <div className="grid grid-rows-7 gap-1 text-[11px] text-muted-foreground" aria-hidden>
          {DAY_LABELS.map((l, i) => (
            <span key={i} className="flex items-center">{l !== null && weekdayShort(l)}</span>
          ))}
        </div>
        <div className="grid flex-1 auto-cols-fr grid-flow-col grid-rows-7 gap-1" role="img" aria-label={tr("Habit completion over the last 12 weeks")}>
          {levels.map((lvl, i) => (
            <span key={i} title={tr("{percent}% completed", { percent: lvl * 25 })} className={cn("aspect-square w-full rounded-[4px]", LEVEL_CLASS[lvl])} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
        {tr("Less")}
        {LEVEL_CLASS.map((c, i) => (
          <span key={i} className={cn("h-3.5 w-3.5 rounded-[4px]", c)} aria-hidden />
        ))}
        {tr("More")}
      </div>
    </div>
  );
}
