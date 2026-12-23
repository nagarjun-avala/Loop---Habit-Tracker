"use client";

import * as React from "react";
import { Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/calendar";
import { crossesMidnight, hmSpaced, MAX_SLEEP_MINUTES, MIN_SLEEP_MINUTES, rangeMinutes, type SleepDay, type SleepEntry, type SleepKind } from "@/lib/sleep";
import { addDaysISO } from "@/lib/calendar";
import { msgs, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

type Mode = "Duration" | "Time range";

interface SleepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: SleepDay;
  /** The sleep being changed, or none to add one. */
  entry: SleepEntry | null;
  onSaved: (day: SleepDay) => void;
}

/** Add or change one sleep, as hours and minutes or as a from-to range. */
export function SleepDialog({ open, onOpenChange, day, entry, onSaved }: SleepDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <SleepForm key={entry?.id ?? "new"} day={day} entry={entry} onSaved={onSaved} onCancel={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function SleepForm({ day, entry, onSaved, onCancel }: { day: SleepDay; entry: SleepEntry | null; onSaved: (d: SleepDay) => void; onCancel: () => void }) {
  const [mode, setMode] = React.useState<Mode>(entry && !entry.start ? "Duration" : "Time range");
  const [kind, setKind] = React.useState<SleepKind>(entry?.kind ?? day.nextKind);
  const [hours, setHours] = React.useState(entry && !entry.start ? String(Math.floor(entry.minutes / 60)) : "");
  const [mins, setMins] = React.useState(entry && !entry.start ? String(entry.minutes % 60) : "");
  const [start, setStart] = React.useState(entry?.start ?? (day.nextKind === "Night" ? "23:00" : "14:00"));
  const [end, setEnd] = React.useState(entry?.end ?? (day.nextKind === "Night" ? "07:00" : "14:30"));
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const length = (() => {
    if (mode === "Time range") return start && end && start !== end ? rangeMinutes(start, end) : null;
    const h = hours.trim() === "" ? 0 : Number(hours);
    const m = mins.trim() === "" ? 0 : Number(mins);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59 || (hours.trim() === "" && mins.trim() === "")) return null;
    return h * 60 + m;
  })();
  const others = day.entries.filter((e) => e.id !== entry?.id);
  const newTotal = others.reduce((a, e) => a + e.minutes, 0) + (length ?? 0);
  const count = others.length + 1;
  const crosses = mode === "Time range" && start && end && crossesMidnight(start, end);

  let note: React.ReactNode = null;
  const bold = { b: (s: string) => <b className="font-semibold">{s}</b> };
  if (length !== null && length >= MIN_SLEEP_MINUTES && length <= MAX_SLEEP_MINUTES) {
    note = (
      <>
        {crosses
          ? trx("<b>{length}</b>, crosses midnight. Started {date}.", bold, { length: hmSpaced(length), date: formatShortDate(addDaysISO(day.date, -1)) })
          : kind === "Nap" ? trx("<b>{length}</b> nap.", bold, { length: hmSpaced(length) }) : trx("<b>{length}</b>.", bold, { length: hmSpaced(length) })}
        {others.length > 0 && <> {tr("Day total becomes {length}.", { length: hmSpaced(newTotal) })}</>}
      </>
    );
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "Duration" && length === null) return setError(tr("Enter how long you slept, in hours and minutes."));
    if (mode === "Time range" && length === null) return setError(tr("Enter when you fell asleep and woke up. They can’t be the same time."));
    if (length! < MIN_SLEEP_MINUTES) return setError(tr("A sleep must be at least {n} minutes.", { n: MIN_SLEEP_MINUTES }));
    if (length! > MAX_SLEEP_MINUTES) return setError(tr("A sleep can be at most {n} hours.", { n: MAX_SLEEP_MINUTES / 60 }));
    const body: Record<string, unknown> = { kind, ...(mode === "Duration" ? { minutes: length } : { start, end }) };
    setBusy(true);
    setError(undefined);
    try {
      const saved = entry
        ? await api.patch<SleepDay>(`/sleep/entries/${entry.id}`, body)
        : await api.post<SleepDay>("/sleep/entries", { ...body, ...(day.isToday ? {} : { date: day.date }) });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle>{entry ? tr("Change sleep") : tr("Log sleep")}</DialogTitle>
        <DialogDescription>{tr("Counts for {date}, the day you woke up.", { date: formatShortDate(day.date) })}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <SegmentedControl<Mode> label={tr("How to log it")} value={mode} options={msgs("Duration", "Time range")} onChange={(m) => (setMode(m), setError(undefined))} />
        {mode === "Time range" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Fell asleep")} htmlFor="sleep-start"><Input id="sleep-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} required /></Field>
            <Field label={tr("Woke up")} htmlFor="sleep-end"><Input id="sleep-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} required /></Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("Hours")} htmlFor="sleep-hours"><Input id="sleep-hours" inputMode="numeric" placeholder="7" value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
            <Field label={tr("Minutes")} htmlFor="sleep-mins"><Input id="sleep-mins" inputMode="numeric" placeholder="30" value={mins} onChange={(e) => setMins(e.target.value)} /></Field>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">{tr("Type")}</span>
          <SegmentedControl<SleepKind> label={tr("Type")} value={kind} options={msgs("Night", "Nap")} onChange={setKind} />
        </div>
        {note && (
          <p className="flex items-center gap-2.5 rounded-xl bg-indigo-50 px-3.5 py-3 text-sm dark:bg-indigo-950/60" aria-live="polite">
            <Moon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden />
            <span>{note}</span>
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
      <DialogFooter className="items-center sm:justify-between">
        <span className="text-sm text-muted-foreground">{day.isToday ? tr("{n} of {max} sleeps today", { n: count, max: day.maxEntries }) : tr("{n} of {max} sleeps that day", { n: count, max: day.maxEntries })}</span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>{tr("Cancel")}</Button>
          <Button type="submit" disabled={busy}>{tr("Save")}</Button>
        </div>
      </DialogFooter>
    </form>
  );
}
