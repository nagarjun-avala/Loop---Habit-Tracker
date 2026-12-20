"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Habit } from "@/lib/types";
import { MAX_NOTE_LENGTH } from "./note-dialog";

interface SlipDialogProps {
  habit: Habit;
  /** Logs the slip, with an optional note. Rejecting keeps the dialog open. */
  onSlip: (note: string) => Promise<void>;
  trigger: React.ReactNode;
  /** "today" or a past day's label, for the wording. */
  dayLabel?: string;
}

/** "I slipped" on a habit to break: confirm, with room to say what happened. */
export function SlipDialog({ habit, onSlip, trigger, dayLabel }: SlipDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [saving, setSaving] = React.useState(false);
  const id = React.useId();

  const onOpenChange = (o: boolean) => {
    if (saving) return;
    setOpen(o);
    if (o) {
      setNote("");
      setError(undefined);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      await onSlip(note);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t log that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const run = habit.streak;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle className="pr-8">Slipped on “{habit.name}”?</DialogTitle>
            <DialogDescription>
              It happens.{" "}
              {run > 0 ? `Your ${run}-day run is kept in your history, and the count starts again ${dayLabel ? "after that day" : "tomorrow"}.` : "Log it and keep going."}
            </DialogDescription>
          </DialogHeader>
          <label htmlFor={id} className="mb-2 block text-sm font-semibold">
            What happened? <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id={id}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MAX_NOTE_LENGTH}
            rows={3}
            placeholder="e.g. Birthday cake at work"
            className="w-full resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {error && <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <DialogFooter className="mt-4">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={saving} className="bg-red-700 text-white hover:bg-red-800 dark:bg-[#C2553B] dark:hover:bg-[#A9472F]">
              {saving ? "Logging…" : "Log slip"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
