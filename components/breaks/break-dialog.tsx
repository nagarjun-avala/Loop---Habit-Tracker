"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { api } from "@/lib/api";
import type { PauseDto } from "@/lib/api-types";
import { addDaysISO } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { firstFreeDay } from "@/lib/use-breaks";
import { cn } from "@/lib/utils";
import { msg, msgs, tr } from "@/lib/i18n";

/** What a break does. In English; show it with tr(). */
export const BREAK_HELP = msg("Going away or unwell? Paused habits expect nothing, keep their streaks and send no reminders.");

/** How far back a break may start, for a holiday you forgot to mark. The API checks the same. */
const BACKDATE_DAYS = 30;

const CHOICES = msgs("All habits", "Let me choose");
type Choice = (typeof CHOICES)[number];

interface BreakDialogProps {
  trigger: React.ReactNode;
  /** The break to change. Left out: take a new one. */
  pause?: PauseDto;
  /** The breaks there are, so a new one starts after them. */
  breaks: PauseDto[];
  onSaved: () => void;
}

/** Take a break, or change one: its days, and which habits it pauses. */
export function BreakDialog({ trigger, pause, breaks, onSaved }: BreakDialogProps) {
  const { today, habits: all } = useHabits();
  // habits to break count clean days whatever happens, so there is nothing to pause
  const habits = all.filter((h) => h.kind !== "break");
  const [open, setOpen] = React.useState(false);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [choice, setChoice] = React.useState<Choice>("All habits");
  const [kept, setKept] = React.useState<ReadonlySet<string>>(new Set());
  const [error, setError] = React.useState<string>();
  const [saving, setSaving] = React.useState(false);
  const id = React.useId();

  const onOpenChange = (o: boolean) => {
    if (saving) return;
    setOpen(o);
    if (!o) return;
    const first = pause?.from ?? firstFreeDay(today, breaks);
    const going = (pause?.keepGoing ?? []).filter((k) => habits.some((h) => h.id === k));
    setFrom(first);
    setTo(pause?.to ?? addDaysISO(first, 6));
    setChoice(going.length ? "Let me choose" : "All habits");
    setKept(new Set(going));
    setError(undefined);
  };

  const flip = (habitId: string) =>
    setKept((k) => {
      const next = new Set(k);
      if (!next.delete(habitId)) next.add(habitId);
      return next;
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!from || !to) return setError(tr("Pick the first and last day."));
    const keepGoing = choice === "All habits" ? [] : habits.filter((h) => kept.has(h.id)).map((h) => h.id);
    if (keepGoing.length > 0 && keepGoing.length === habits.length) return setError(tr("Pick at least one habit to pause."));
    setSaving(true);
    setError(undefined);
    try {
      const body = { from, to, keepGoing };
      if (pause) await api.put<PauseDto>(`/me/pauses/${pause.id}`, body);
      else await api.post<PauseDto>("/me/pauses", body);
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const earliest = today && addDaysISO(today, -BACKDATE_DAYS);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle className="pr-8">{pause ? tr("Change break") : tr("Take a break")}</DialogTitle>
            <DialogDescription>{tr(BREAK_HELP)}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("First day")} htmlFor={`${id}-from`} className="min-w-0">
              <Input id={`${id}-from`} type="date" value={from} min={pause && pause.from < earliest ? pause.from : earliest || undefined} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label={tr("Last day")} htmlFor={`${id}-to`} className="min-w-0">
              <Input id={`${id}-to`} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>

          {habits.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-sm font-semibold">{tr("Habits to pause")}</p>
              <SegmentedControl label={tr("Habits to pause")} value={choice} options={CHOICES} onChange={setChoice} />
              {choice === "Let me choose" && (
                <ul className="mt-2" aria-label={tr("Habits to pause")}>
                  {habits.map((h) => {
                    const pausing = !kept.has(h.id);
                    return (
                      <li key={h.id} className="border-b border-muted last:border-0">
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5">
                          <input type="checkbox" checked={pausing} onChange={() => flip(h.id)} className="peer sr-only" />
                          <span
                            aria-hidden
                            className={cn(
                              "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card",
                              pausing ? "border-primary bg-primary text-primary-foreground" : "border-check"
                            )}
                          >
                            {pausing && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1 break-words text-[15px]">{h.name}</span>
                          {!pausing && <span className="shrink-0 text-sm text-muted-foreground">{tr("Keeps going")}</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          <p className="mt-4 text-sm text-muted-foreground">{tr("To-dos still show and remind you. Habits to break keep counting clean days.")}</p>
          {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={saving}>{tr("Cancel")}</Button>
            </DialogClose>
            <Button type="submit" disabled={saving}>{pause ? tr("Save changes") : tr("Start break")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
