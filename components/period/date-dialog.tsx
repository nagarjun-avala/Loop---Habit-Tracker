"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addDaysISO } from "@/lib/calendar";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface DateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  today: string;
  /** The first day that can be picked. */
  min: string;
  /** Saves the day; the dialog closes when it says true. */
  onPick: (date: string) => Promise<boolean>;
}

/** "Which day?": today, yesterday, or another one. */
export function DateDialog({ open, onOpenChange, ...rest }: DateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <DateForm {...rest} onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function DateForm({ title, description, today, min, onPick, onClose }: Omit<DateDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const yesterday = addDaysISO(today, -1);
  const [pick, setPick] = React.useState<"today" | "yesterday" | "other">("today");
  const [other, setOther] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const options = [
    { id: "today", label: tr("Today") },
    ...(yesterday >= min ? [{ id: "yesterday", label: tr("Yesterday") } as const] : []),
    { id: "other", label: tr("Another day") },
  ] as const;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const date = pick === "today" ? today : pick === "yesterday" ? yesterday : other;
    if (!date || date < min || date > today) return setError(date > today ? tr("That day hasn’t happened yet.") : date ? tr("Pick a later day.") : tr("Pick a day."));
    setBusy(true);
    if (await onPick(date)) onClose();
    else setBusy(false);
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div role="radiogroup" aria-label={title} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={pick === o.id} onClick={() => (setPick(o.id), setError(undefined))}
            className={cn("min-h-11 rounded-xl border px-4 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pick === o.id ? "border-pink-400 bg-pink-100 font-semibold text-pink-800 dark:bg-pink-950 dark:text-pink-200" : "hover:bg-muted")}>
            {o.label}
          </button>
        ))}
      </div>
      {pick === "other" && (
        <Field label={tr("Date")} htmlFor="period-date" className="mt-4 max-w-xs">
          <Input id="period-date" type="date" min={min} max={today} value={other} onChange={(e) => (setOther(e.target.value), setError(undefined))} aria-invalid={!!error} />
        </Field>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : tr("Save")}</Button>
      </DialogFooter>
    </form>
  );
}
