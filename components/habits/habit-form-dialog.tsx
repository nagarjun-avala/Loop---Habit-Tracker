"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { useHabits } from "@/lib/habits-context";
import { timedGroups } from "@/lib/constants";
import { groupForTime, toInputTime } from "@/lib/time";
import { DAILY } from "@/lib/schedule";
import type { Habit, Schedule, TimedGroup } from "@/lib/types";
import { SchedulePicker } from "./schedule-picker";

const MAX_NAME = 60;

interface HabitFormDialogProps {
  trigger: React.ReactNode;
  /** Pass a habit to edit it; omit to add a new one. */
  habit?: Habit;
}

export function HabitFormDialog({ trigger, habit }: HabitFormDialogProps) {
  const { addHabit, updateHabit } = useHabits();
  const weekStartsOn = useAuth().user?.weekStartsOn ?? 1;
  const editing = !!habit;

  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [time, setTime] = React.useState("08:00");
  const [group, setGroup] = React.useState<TimedGroup>("Morning");
  // off = an "Anytime" habit: no time, no time of day, but it keeps its repeat settings
  const [hasTime, setHasTime] = React.useState(true);
  const [schedule, setSchedule] = React.useState<Schedule>(DAILY);
  const [error, setError] = React.useState<string>();
  const [formError, setFormError] = React.useState<string>();
  const [submitting, setSubmitting] = React.useState(false);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setName(habit?.name ?? "");
      setHasTime(habit ? habit.group !== "Anytime" : true);
      setTime(habit?.time ? toInputTime(habit.time) : "08:00");
      setGroup(habit && habit.group !== "Anytime" ? habit.group : "Morning");
      setSchedule(habit?.schedule ?? DAILY);
      setError(undefined);
      setFormError(undefined);
    }
  };

  const onTimeChange = (value: string) => {
    setTime(value);
    if (value) setGroup(groupForTime(value));
  };

  const onHasTimeChange = (on: boolean) => {
    setHasTime(on);
    if (on && time) setGroup(groupForTime(time)); // a time you chose earlier picks its time of day again
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Give your habit a name.");
    if (hasTime && !time) return setError("Pick a time for this habit.");
    // an Anytime habit is sent without a time, in the Anytime group
    const timing = hasTime ? { group, time } : { group: "Anytime" as const, time: null };
    setSubmitting(true);
    setFormError(undefined);
    try {
      if (habit) await updateHabit(habit.id, { name, ...timing, schedule });
      else await addHabit({ name, ...timing, schedule });
      setOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit habit" : "Add a habit"}</DialogTitle>
            <DialogDescription>{editing ? "Your history stays. Streaks are recalculated if you change how often." : "Small and specific is easier to keep."}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Field label="Habit name" htmlFor="habit-name" error={error}>
              <Input
                id="habit-name"
                autoFocus
                maxLength={MAX_NAME}
                placeholder="e.g. Stretch for 5 minutes"
                value={name}
                aria-invalid={!!error}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(undefined);
                }}
              />
            </Field>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">Set a time</p>
                <p className="text-sm text-muted-foreground">{hasTime ? "Listed at that time of day." : "No set time. It sits under Anytime."}</p>
              </div>
              <Switch label="Set a time" checked={hasTime} onCheckedChange={onHasTimeChange} />
            </div>
            {hasTime && (
              <>
                <Field label="Time" htmlFor="habit-time">
                  <Input id="habit-time" type="time" value={time} onChange={(e) => onTimeChange(e.target.value)} />
                </Field>
                <Field label="Time of day">
                  <SegmentedControl label="Time of day" value={group} options={timedGroups as TimedGroup[]} onChange={setGroup} />
                </Field>
              </>
            )}
            <Field label="How often">
              <SchedulePicker value={schedule} onChange={setSchedule} weekStartsOn={weekStartsOn} />
            </Field>
          </div>

          {formError && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{formError}</p>}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : editing ? "Save changes" : "Add habit"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
