"use client";

import { TreePalm } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatShortDate } from "@/lib/calendar";
import { useBreaks } from "@/lib/use-breaks";
import { tr } from "@/lib/i18n";
import { BreakDialog } from "./break-dialog";

const BUTTON = "min-h-10 px-4 text-sm max-sm:flex-1";

/** On Today during a break: until when, and how to change or end it. */
export function BreakCard() {
  const { breaks, current, changed, end, busy } = useBreaks();
  if (!current) return null;
  return (
    <section aria-label={tr("On a break")} className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl border border-pause-border bg-pause px-5 py-4">
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-pause-foreground">
        <TreePalm className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-lg font-semibold leading-snug">{tr("On a break until {date}", { date: formatShortDate(current.to) })}</h2>
        <p className="text-sm text-foreground/80">{tr("Your streaks are kept, and paused habits send no reminders.")}</p>
      </div>
      <div className="flex gap-3 max-sm:basis-full">
        <BreakDialog pause={current} breaks={breaks} onSaved={changed} trigger={<Button variant="outline" className={BUTTON}>{tr("Change")}</Button>} />
        <Button variant="outline" className={BUTTON} disabled={busy} onClick={() => void end(current.id)}>{tr("End break")}</Button>
      </div>
    </section>
  );
}
