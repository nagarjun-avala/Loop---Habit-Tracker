"use client";

import { formatInstantDay } from "@/lib/format";
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";
import { api } from "@/lib/api";
import type { ArchivedHabitDto } from "@/lib/api-types";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import { describeSchedule } from "@/lib/schedule";
import { colorFrom, iconFrom } from "@/lib/habit-look";
import { formatTimeInput } from "@/lib/time";
import { HabitBadge } from "./habit-badge";
import { tr } from "@/lib/i18n";


/** Habits you deleted, with a way to bring each one back (history and streak included). Hidden when there are none. */
export function DeletedHabits() {
  const { version, restoreHabit } = useHabits();
  const [items, setItems] = React.useState<ArchivedHabitDto[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);

  // re-read after every change, so a habit deleted on this page shows up here straight away
  React.useEffect(() => {
    let live = true;
    api.get<{ habits: ArchivedHabitDto[] }>("/habits/archived").then(
      (res) => live && setItems(res.habits),
      () => undefined
    );
    return () => {
      live = false;
    };
  }, [version]);

  if (items.length === 0) return null;

  const restore = async (h: ArchivedHabitDto) => {
    setBusy(h.id);
    try {
      await restoreHabit(h.id);
      setItems((xs) => xs.filter((x) => x.id !== h.id));
    } catch {
      notify(tr("Couldn’t restore that habit. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SectionCard title={tr("Deleted habits")} description={tr("Bring one back with its history and streak.")} className="mt-6">
      <ul>
        {items.map((h) => (
          <li key={h.id} className="flex items-center gap-3 border-b border-muted py-2 last:border-0">
            <HabitBadge name={h.name} icon={iconFrom(h.icon)} color={colorFrom(h.color)} className="opacity-60 max-[359px]:hidden" />
            <div className="min-w-0 flex-1">
              <p className="text-base font-medium sm:truncate">{h.name}</p>
              <p className="text-sm text-muted-foreground sm:truncate">
                {h.time ? formatTimeInput(h.time) : tr("Any time")} · {describeSchedule(h.schedule)} · {tr("Deleted {date}", { date: formatInstantDay(h.archivedAt) })}
              </p>
            </div>
            <Button variant="outline" className="min-h-9 shrink-0 px-4 text-sm" disabled={busy !== null} onClick={() => void restore(h)} aria-label={tr("Restore {name}", { name: h.name })}>
              <RotateCcw className="h-4 w-4" aria-hidden /> {tr("Restore")}
            </Button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
