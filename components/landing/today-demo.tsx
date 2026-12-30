"use client";

import * as React from "react";
import { HabitBadge } from "@/components/habits/habit-badge";
import { HabitCheck } from "@/components/habits/habit-check";
import { ProgressRing } from "@/components/habits/progress-ring";
import { formatClock } from "@/lib/format";
import { msg, tr } from "@/lib/i18n";
import { streakLabel } from "@/lib/schedule";
import { cn } from "@/lib/utils";

/** `streak` is without today, so a tick adds one. */
const HABITS = [
  { name: msg("Wake up at 6:30"), time: "06:30", icon: "sun", color: "blue", streak: 13 },
  { name: msg("Meditate for 10 minutes"), time: "08:00", icon: "brain", color: "violet", streak: 4 },
  { name: msg("Walk after lunch"), time: "13:30", icon: "footprints", color: "green", streak: 8 },
  { name: msg("Write a journal entry"), time: "21:00", icon: "pen-line", color: "teal", streak: 10 },
] as const;

/** A small working Today card for visitors to try. Nothing is saved. */
export function TodayDemo() {
  const [done, setDone] = React.useState<readonly boolean[]>([true, true, false, false]);
  const count = done.filter(Boolean).length;
  const all = count === HABITS.length;
  const toggle = (i: number) => setDone((d) => d.map((x, j) => (j === i ? !x : x)));

  return (
    <section aria-label={tr("Try Loop")} className="relative rounded-3xl border bg-card p-4 shadow-[0_24px_60px_-28px_rgba(27,31,29,.35)] sm:p-6">
      <div className="flex items-center gap-5 border-b pb-4">
        <div className="shrink-0"><ProgressRing done={count} total={HABITS.length} size={104} /></div>
        <div aria-live="polite">
          <h2 className="text-xl font-semibold">{all ? tr("That’s the whole day.") : tr("Today’s habits")}</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">{all ? tr("Every streak goes on tomorrow.") : tr("Go on, tick one off.")}</p>
        </div>
      </div>
      <ul className="mt-2">
        {HABITS.map((h, i) => {
          const name = tr(h.name);
          return (
            <li key={h.name} className="flex items-center gap-3 border-b border-muted py-2.5 last:border-0">
              <HabitCheck checked={done[i]!} label={done[i] ? tr("Mark {name} incomplete", { name }) : tr("Mark {name} done", { name })} onToggle={() => toggle(i)} />
              <HabitBadge name={name} icon={h.icon} color={h.color} className="max-[359px]:hidden" />
              <div className="min-w-0 flex-1">
                <p className={cn("font-medium", done[i] && "text-muted-foreground line-through")}>{name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatClock(h.time)} · <span className="whitespace-nowrap font-semibold text-success">{streakLabel({ streak: h.streak + (done[i] ? 1 : 0), streakUnit: "day" })}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
