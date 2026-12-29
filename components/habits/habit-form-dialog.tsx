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
import type { Habit, HabitKind, Schedule, TimedGroup } from "@/lib/types";
import { MAX_TIMED_MINUTES } from "@/lib/habit-timer";
import type { HabitColor, HabitIcon } from "@/lib/habit-look";
import { MinutesPicker } from "./minutes-picker";
import { LookPicker } from "./look-picker";
import { ReminderTimes } from "./reminder-times";
import { SchedulePicker } from "./schedule-picker";
import { msgs, tr } from "@/lib/i18n";

const MAX_NAME = 60;
/** How far back "Clean since" can go (the API allows the same). */
const CLEAN_SINCE_MAX_YEARS = 5;
const earliestCleanSince = (today: string) => `${Number(today.slice(0, 4)) - CLEAN_SINCE_MAX_YEARS}${today.slice(4)}`;
const KIND_LABELS = msgs("Build a habit", "Break a habit");
type KindLabel = (typeof KIND_LABELS)[number];
const kindLabel = (k: HabitKind): KindLabel => (k === "break" ? "Break a habit" : "Build a habit");

/** How a habit is done for the day: a tick, an amount ("8 glasses"), or minutes on a timer. */
const GOAL_KINDS = msgs("Tick it off", "Count", "Time it");
type GoalKind = (typeof GOAL_KINDS)[number];
const goalKindOf = (h: Habit | undefined): GoalKind => (!h?.goal ? "Tick it off" : h.goal.timed ? "Time it" : "Count");

/** The minutes to start from: a timed goal's, or a count goal's that was already in minutes ("10 minutes" becomes a timer as it is). */
function minutesOf(h: Habit | undefined) {
  if (!h?.goal || h.goal.target > MAX_TIMED_MINUTES) return null;
  return h.goal.timed || /^(min|mins|minute|minutes|मिनट|నిమిషాలు|నిమిషం)$/i.test(h.goal.unit ?? "") ? h.goal.target : null;
}

interface HabitFormDialogProps {
  trigger: React.ReactNode;
  /** Pass a habit to edit it; omit to add a new one. */
  habit?: Habit;
}

export function HabitFormDialog({ trigger, habit }: HabitFormDialogProps) {
  const { addHabit, updateHabit, today } = useHabits();
  const weekStartsOn = useAuth().user?.weekStartsOn ?? 1;
  const editing = !!habit;

  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<HabitKind>("build");
  const [cleanSince, setCleanSince] = React.useState("");
  const [cleanError, setCleanError] = React.useState<string>();
  const [name, setName] = React.useState("");
  const [time, setTime] = React.useState("08:00");
  const [group, setGroup] = React.useState<TimedGroup>("Morning");
  // off = an "Anytime" habit: no time, no time of day, but it keeps its repeat settings
  const [hasTime, setHasTime] = React.useState(true);
  const [schedule, setSchedule] = React.useState<Schedule>(DAILY);
  const [goalKind, setGoalKind] = React.useState<GoalKind>("Tick it off");
  const [target, setTarget] = React.useState("8");
  const [unit, setUnit] = React.useState("");
  const [minutes, setMinutes] = React.useState("20");
  const [icon, setIcon] = React.useState<HabitIcon | null>(null);
  const [color, setColor] = React.useState<HabitColor | null>(null);
  const [remind, setRemind] = React.useState(false);
  const [reminders, setReminders] = React.useState<string[]>([]);
  const [reminderError, setReminderError] = React.useState<string>();
  const [goalError, setGoalError] = React.useState<string>();
  const [error, setError] = React.useState<string>();
  const [formError, setFormError] = React.useState<string>();
  const [submitting, setSubmitting] = React.useState(false);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setName(habit?.name ?? "");
      setKind(habit?.kind ?? "build");
      setCleanSince(habit?.cleanSince ?? today);
      setCleanError(undefined);
      setHasTime(habit ? habit.group !== "Anytime" : true);
      setTime(habit?.time ? toInputTime(habit.time) : "08:00");
      setGroup(habit && habit.group !== "Anytime" ? habit.group : "Morning");
      setSchedule(habit?.schedule ?? DAILY);
      setGoalKind(goalKindOf(habit));
      setTarget(String((!habit?.goal?.timed && habit?.goal?.target) || 8));
      setUnit((!habit?.goal?.timed && habit?.goal?.unit) || "");
      setMinutes(String(minutesOf(habit) ?? 20));
      setIcon(habit?.icon ?? null);
      setColor(habit?.color ?? null);
      setRemind(!!habit?.reminders.length);
      setReminders(habit?.reminders ?? []);
      setReminderError(undefined);
      setGoalError(undefined);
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
    if (!name.trim()) return setError(tr("Give your habit a name."));
    if (kind === "break") return submitBreak();
    if (hasTime && !time) return setError(tr("Pick a time for this habit."));
    // an Anytime habit is sent without a time, in the Anytime group
    const timing = hasTime ? { group, time } : { group: "Anytime" as const, time: null };
    const timed = goalKind === "Time it";
    const goalNumber = Number(timed ? minutes : target);
    if (timed && !(Number.isInteger(goalNumber) && goalNumber >= 1 && goalNumber <= MAX_TIMED_MINUTES)) return setGoalError(tr("Enter whole minutes from 1 to {n}.", { n: MAX_TIMED_MINUTES }));
    if (goalKind === "Count" && !(Number.isInteger(goalNumber) && goalNumber >= 1 && goalNumber <= 10_000)) return setGoalError(tr("Enter a whole number from 1 to 10,000."));
    const goal = timed ? { target: goalNumber, unit: "minutes", timed } : goalKind === "Count" ? { target: goalNumber, unit: unit.trim() || null } : null;
    if (remind && reminders.some((t) => !t)) return setReminderError(tr("Fill in each reminder time, or remove it."));
    const reminderTimes = remind ? [...new Set(reminders)].sort() : [];
    setSubmitting(true);
    setFormError(undefined);
    try {
      if (habit) await updateHabit(habit.id, { name, ...timing, schedule, goal, icon, color, reminders: reminderTimes });
      else await addHabit({ name, ...timing, schedule, goal, icon, color, reminders: reminderTimes });
      setOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const breaking = kind === "break";

  // A habit to break has only a name, a look and the day it's been clean since
  const submitBreak = async () => {
    if (!cleanSince) return setCleanError(tr("Pick the first clean day."));
    if (cleanSince > today) return setCleanError(tr("Clean since can't be in the future."));
    if (cleanSince < earliestCleanSince(today)) return setCleanError(tr("Clean since can go back at most {n} years.", { n: CLEAN_SINCE_MAX_YEARS }));
    setSubmitting(true);
    setFormError(undefined);
    try {
      if (habit) await updateHabit(habit.id, { name, icon, color, cleanSince });
      else await addHabit({ name, group: "Anytime", time: null, schedule: DAILY, icon, color, kind: "break", cleanSince });
      setOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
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
            <DialogTitle>{editing ? tr("Edit habit") : tr("Add a habit")}</DialogTitle>
            <DialogDescription>
              {editing
                ? breaking
                  ? tr("Your slips stay. Moving clean since later drops slips before it.")
                  : tr("Your history stays. Streaks are recalculated if you change how often.")
                : breaking
                  ? tr("Every day counts as clean until you log a slip.")
                  : tr("Small and specific is easier to keep.")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {!editing && (
              <Field label={tr("What kind")}>
                <SegmentedControl label={tr("What kind")} value={kindLabel(kind)} options={KIND_LABELS} onChange={(l) => setKind(l === "Break a habit" ? "break" : "build")} />
              </Field>
            )}
            <Field label={tr("Habit name")} htmlFor="habit-name" error={error}>
              <Input
                id="habit-name"
                autoFocus
                maxLength={MAX_NAME}
                placeholder={breaking ? tr("e.g. No phone in bed") : tr("e.g. Stretch for 5 minutes")}
                value={name}
                aria-invalid={!!error}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(undefined);
                }}
              />
            </Field>
            <LookPicker name={name} icon={icon} color={color} onIconChange={setIcon} onColorChange={setColor} />
            {breaking && (
              <Field label={tr("Clean since")} htmlFor="habit-clean-since" error={cleanError}>
                <Input
                  id="habit-clean-since"
                  type="date"
                  min={earliestCleanSince(today)}
                  max={today}
                  value={cleanSince}
                  aria-invalid={!!cleanError}
                  onChange={(e) => {
                    setCleanSince(e.target.value);
                    if (cleanError) setCleanError(undefined);
                  }}
                />
                <p className="text-sm text-muted-foreground">{tr("Already stopped a while ago? Pick the first day you didn’t do it, up to {n} years back.", { n: CLEAN_SINCE_MAX_YEARS })}</p>
              </Field>
            )}
            {!breaking && (
              <>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">{tr("Set a time")}</p>
                  <p className="text-sm text-muted-foreground">{hasTime ? tr("Listed at that time of day.") : tr("No set time. It sits under Anytime.")}</p>
                </div>
                <Switch label={tr("Set a time")} checked={hasTime} onCheckedChange={onHasTimeChange} />
              </div>
              {hasTime && (
                <>
                  <Field label={tr("Time")} htmlFor="habit-time">
                    <Input id="habit-time" type="time" value={time} onChange={(e) => onTimeChange(e.target.value)} />
                  </Field>
                  <Field label={tr("Time of day")}>
                    <SegmentedControl label={tr("Time of day")} value={group} options={timedGroups as TimedGroup[]} onChange={setGroup} />
                  </Field>
              </>
            )}
            <Field label={tr("Goal")}>
              <SegmentedControl
                label={tr("Goal")}
                value={goalKind}
                options={GOAL_KINDS}
                onChange={(k) => {
                  setGoalKind(k);
                  setGoalError(undefined);
                }}
              />
              {goalKind !== "Time it" && <p className="text-sm text-muted-foreground">{goalKind === "Count" ? tr("Done once you reach the goal for the day.") : tr("Just done or not done.")}</p>}
            </Field>
            {goalKind === "Time it" && (
              <MinutesPicker
                value={minutes}
                error={goalError}
                onChange={(m) => {
                  setMinutes(m);
                  setGoalError(undefined);
                }}
              />
            )}
            {goalKind === "Count" && (
              <div className="grid grid-cols-2 gap-3">
                <Field label={tr("Daily goal")} htmlFor="habit-goal" error={goalError}>
                  <Input
                    id="habit-goal"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10000}
                    value={target}
                    aria-invalid={!!goalError}
                    onChange={(e) => {
                      setTarget(e.target.value);
                      if (goalError) setGoalError(undefined);
                    }}
                  />
                </Field>
                <Field label={tr("Unit (optional)")} htmlFor="habit-unit">
                  <Input id="habit-unit" maxLength={20} placeholder={tr("e.g. glasses")} value={unit} onChange={(e) => setUnit(e.target.value)} />
                </Field>
              </div>
            )}
            <Field label={tr("How often")}>
              <SchedulePicker value={schedule} onChange={setSchedule} weekStartsOn={weekStartsOn} today={today} />
            </Field>
            <ReminderTimes
              enabled={remind}
              onEnabledChange={setRemind}
              times={reminders}
              onTimesChange={(t) => {
                setReminders(t);
                if (reminderError) setReminderError(undefined);
              }}
              suggested={hasTime && time ? time : "09:00"}
            />
            {reminderError && <p role="alert" className="-mt-2 text-sm text-red-600 dark:text-red-400">{reminderError}</p>}
            </>
            )}
          </div>

          {formError && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{formError}</p>}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">{tr("Cancel")}</Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>{submitting ? tr("Saving…") : editing ? tr("Save changes") : tr("Add habit")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
