"use client";

import * as React from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { CYCLE_LENGTHS, PERIOD_LENGTHS, type PeriodOverview } from "@/lib/period";
import { LengthSelect } from "./length-select";
import { PeriodIcon } from "./parts";

interface PeriodSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
  earliest: string;
  onSaved: (o: PeriodOverview) => void;
}

/** What Loop keeps, a yes to it, and up to three answers for a first estimate. */
export function PeriodSetupDialog({ open, onOpenChange, ...rest }: PeriodSetupDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <SetupForm {...rest} onCancel={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function SetupForm({ today, earliest, onSaved, onCancel }: Omit<PeriodSetupDialogProps, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const [last, setLast] = React.useState("");
  const [unsure, setUnsure] = React.useState(false);
  const [periodLength, setPeriodLength] = React.useState<number | null>(null);
  const [cycleLength, setCycleLength] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unsure && !last) return setError(tr("Pick a day, or choose “I don’t remember”."));
    if (!unsure && last > today) return setError(tr("That day hasn’t happened yet."));
    if (!unsure && last < earliest) return setError(tr("Pick a day in the last year."));
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await api.post<PeriodOverview>("/period/setup", { agree: true, lastStart: unsure ? null : last, cycleLength, periodLength }));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2.5 pr-8"><PeriodIcon />{tr("Track your period")}</DialogTitle>
        <DialogDescription>{tr("These answers give a first estimate. Loop then learns from what you log.")}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <div>
          <Field label={tr("When did your last period start?")} htmlFor="period-last" error={error}>
            <Input id="period-last" type="date" min={earliest} max={today} disabled={unsure} value={unsure ? "" : last} aria-invalid={!!error} onChange={(e) => (setLast(e.target.value), setError(undefined))} />
          </Field>
          <button type="button" aria-pressed={unsure} onClick={() => (setUnsure(!unsure), setError(undefined))}
            className="mt-1 min-h-10 rounded-md text-sm font-semibold text-pink-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-pink-200">
            {unsure ? tr("Pick a day instead") : tr("I don’t remember")}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LengthSelect id="period-setup-length" label={tr("It usually lasts")} none={tr("I’m not sure")} range={PERIOD_LENGTHS} value={periodLength} onChange={setPeriodLength} />
          <LengthSelect id="period-setup-cycle" label={tr("Usual cycle")} none={tr("I’m not sure")} range={CYCLE_LENGTHS} value={cycleLength} onChange={setCycleLength} />
        </div>
        <p className="-mt-2 text-[13px] text-muted-foreground">{tr("A cycle runs from the first day of one period to the day before the next.")}</p>
        <div className="rounded-xl bg-pink-50 px-4 py-3 text-sm dark:bg-pink-950/50">
          <p className="flex items-center gap-1.5 font-semibold"><LockKeyhole className="h-4 w-4" aria-hidden />{tr("Your period data")}</p>
          <p className="mt-1">{tr("Loop saves the dates, flow, symptoms and notes you add, to show them to you and work out the next date. No one you share habits with can see them. You can delete them at any time in Settings.")}</p>
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : tr("Agree and turn on")}</Button>
      </DialogFooter>
    </form>
  );
}
