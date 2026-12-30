"use client";

import { BreakDialog } from "@/components/breaks/break-dialog";
import { Button } from "@/components/ui/button";
import type { PauseDto } from "@/lib/api-types";
import { formatRange, formatShortDate } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { useBreaks } from "@/lib/use-breaks";
import { tr } from "@/lib/i18n";

const SMALL = "min-h-9 px-4 text-sm";

/** The breaks under way and to come, with their habits, and a way to take one. */
export function BreakSetting() {
  const { habits } = useHabits();
  const { breaks, today, changed, end, busy } = useBreaks();
  const pausable = habits.filter((h) => h.kind !== "break");
  const which = (p: PauseDto) => {
    const paused = pausable.filter((h) => !p.keepGoing?.includes(h.id)).length;
    return paused === pausable.length ? tr("All habits") : tr("{n} of {total} habits", { n: paused, total: pausable.length });
  };

  return (
    <>
      {breaks.length > 0 && (
        <ul aria-label={tr("Breaks")} className="mb-4">
          {breaks.map((p) => {
            const ongoing = p.from <= today;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-muted py-3 first:pt-0">
                <div className="min-w-0 flex-1 basis-44">
                  <p className="text-base font-medium">
                    {p.from === p.to ? formatShortDate(p.from) : formatRange(p.from, p.to)}
                    {ongoing && <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-pause px-2.5 py-0.5 text-xs font-semibold text-pause-foreground">{tr("On a break")}</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">{which(p)}</p>
                </div>
                <div className="flex gap-2">
                  <BreakDialog pause={p} breaks={breaks} onSaved={changed} trigger={<Button variant="outline" className={SMALL}>{tr("Change")}</Button>} />
                  <Button variant="outline" className={SMALL} disabled={busy} onClick={() => void end(p.id)}>
                    {ongoing ? tr("End break") : tr("Cancel")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <BreakDialog breaks={breaks} onSaved={changed} trigger={<Button variant="outline">{tr("Take a break")}</Button>} />
    </>
  );
}
