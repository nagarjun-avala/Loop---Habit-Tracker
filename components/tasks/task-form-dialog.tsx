"use client";

import * as React from "react";
import { RepeatFields, ruleForUnit } from "@/components/repeat/repeat-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { presetLabel, presetOf, presetRule, type RepeatEnds, type RepeatPreset, type RepeatRule } from "@/lib/repeat";
import { useTasks, type TaskRepeatInput } from "@/lib/tasks-context";
import type { Task } from "@/lib/types";
import { msgs, tr } from "@/lib/i18n";

const MAX_TITLE = 120;
const PRESETS: RepeatPreset[] = ["none", "daily", "weekdays", "weekly", "monthly", "yearly", "custom"];
const ENDS = msgs("Never", "On a date", "After N times");
type EndsLabel = (typeof ENDS)[number];
const endsLabel = (e: RepeatEnds): EndsLabel => (e.type === "on" ? "On a date" : e.type === "after" ? "After N times" : "Never");

interface TaskFormDialogProps {
  trigger: React.ReactNode;
  /** Pass a task to edit it; leave out to add one. */
  task?: Task;
  /** A new task's date: today, unless the caller says otherwise. */
  defaultDate?: string;
}

/** Add or edit a task: a title, an optional date and time, and how it repeats (quick choices, or a custom rule). */
export function TaskFormDialog({ trigger, task, defaultDate }: TaskFormDialogProps) {
  const { addTask, updateTask, deleteTask, today } = useTasks();
  const weekStartsOn = useAuth().user?.weekStartsOn ?? 1;
  const editing = !!task;

  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [hasDate, setHasDate] = React.useState(true);
  const [date, setDate] = React.useState("");
  const [time, setTime] = React.useState("");
  const [preset, setPreset] = React.useState<RepeatPreset>("none");
  const [rule, setRule] = React.useState<RepeatRule>(() => ruleForUnit("week", 1, today || "2026-01-01"));
  const [ends, setEnds] = React.useState<RepeatEnds>({ type: "never" });
  const [countText, setCountText] = React.useState("10");
  const [fromDone, setFromDone] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [formError, setFormError] = React.useState<string>();
  const [submitting, setSubmitting] = React.useState(false);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    const start = task?.date ?? defaultDate ?? today;
    setTitle(task?.title ?? "");
    setHasDate(task ? !!task.date : true);
    setDate(start);
    setTime(task?.time ?? "");
    setPreset(presetOf(task?.repeat ?? null, task?.date ?? null));
    setRule(task?.repeat?.rule ?? ruleForUnit("week", 1, start));
    setEnds(task?.repeat?.ends ?? { type: "never" });
    setCountText(String(task?.repeat?.ends.type === "after" ? task.repeat.ends.count : 10));
    setFromDone(task?.repeat?.fromDone ?? false);
    setError(undefined);
    setFormError(undefined);
  };

  const onDateChange = (value: string) => {
    setDate(value);
    // a custom rule follows the task's date, the same as the server does
    if (value) setRule((r) => ({ ...r, start: value }));
  };

  const onPresetChange = (p: RepeatPreset) => {
    if (p === "custom" && preset !== "custom" && date) setRule(preset === "none" ? ruleForUnit("week", 1, date) : presetRule(preset, date));
    setPreset(p);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError(tr("Give the to-do a name."));
    if (hasDate && !date) return setFormError(tr("Pick a date, or turn off the date."));
    const repeats = hasDate && preset !== "none";
    let repeat: TaskRepeatInput | null = null;
    if (repeats && preset === "custom") {
      let end = ends;
      if (end.type === "after") {
        const n = Number(countText);
        if (!(Number.isInteger(n) && n >= 1 && n <= 999)) return setFormError(tr("Enter how many times, from 1 to 999."));
        end = { type: "after", count: n };
      }
      if (end.type === "on" && (!end.date || end.date < date)) return setFormError(tr("Pick an end date on or after the to-do’s date."));
      repeat = { rule: { ...rule, start: date }, ends: end, fromDone };
    } else if (repeats && preset !== "custom") {
      repeat = { rule: presetRule(preset, date), ends: { type: "never" }, fromDone: false };
    }
    const input = { title: title.trim(), date: hasDate ? date : null, time: hasDate && time ? time : null, repeat };
    setSubmitting(true);
    setFormError(undefined);
    try {
      if (task) await updateTask(task.id, input);
      else await addTask(input);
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
            <DialogTitle>{editing ? tr("Edit to-do") : tr("Add to-do")}</DialogTitle>
            <DialogDescription>{editing ? tr("Changes apply from now on. Past ticks stay.") : tr("A one-off to-do, or one that comes back.")}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Field label={tr("To-do")} htmlFor="task-title" error={error}>
              <Input
                id="task-title"
                autoFocus
                maxLength={MAX_TITLE}
                placeholder={tr("e.g. Pay the electricity bill")}
                value={title}
                aria-invalid={!!error}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(undefined);
                }}
              />
            </Field>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{tr("Set a date")}</p>
                <p className="text-sm text-muted-foreground">{hasDate ? tr("It shows on that day, and as late after it.") : tr("No date. It never goes late.")}</p>
              </div>
              <Switch label={tr("Set a date")} checked={hasDate} onCheckedChange={setHasDate} />
            </div>

            {hasDate && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={tr("Date")} htmlFor="task-date">
                    <Input id="task-date" type="date" value={date} onChange={(e) => onDateChange(e.target.value)} />
                  </Field>
                  <Field label={tr("Time (optional)")} htmlFor="task-time">
                    <Input id="task-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                  </Field>
                </div>

                <Field label={tr("Repeat")} htmlFor="task-repeat">
                  <select
                    id="task-repeat"
                    value={preset}
                    onChange={(e) => onPresetChange(e.target.value as RepeatPreset)}
                    className="h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {PRESETS.map((p) => <option key={p} value={p}>{presetLabel(p, date || null)}</option>)}
                  </select>
                </Field>

                {preset === "custom" && (
                  <div className="flex flex-col gap-4 rounded-2xl border p-4" role="group" aria-label={tr("Custom repeat")}>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold">{tr("Count from when I finish")}</p>
                        <p className="text-sm text-muted-foreground">{fromDone ? tr("The next one is counted from the day you tick it.") : tr("Keeps to the calendar, even if you tick it late.")}</p>
                      </div>
                      <Switch label={tr("Count from when I finish")} checked={fromDone} onCheckedChange={setFromDone} />
                    </div>

                    {fromDone ? (
                      <RepeatFields
                        idPrefix="task-repeat"
                        value={{ unit: rule.unit, every: rule.every, start: date || today }}
                        onChange={(r) => setRule(ruleForUnit(r.unit, r.every, date || today))}
                        weekStartsOn={weekStartsOn}
                        note={tr("Counted from each tick.")}
                      />
                    ) : (
                      <RepeatFields idPrefix="task-repeat" value={{ ...rule, start: date || today }} onChange={setRule} weekStartsOn={weekStartsOn} />
                    )}

                    <Field label={tr("Ends")}>
                      <SegmentedControl
                        label={tr("Ends")}
                        value={endsLabel(ends)}
                        options={ENDS}
                        onChange={(l) => setEnds(l === "Never" ? { type: "never" } : l === "On a date" ? { type: "on", date: ends.type === "on" ? ends.date : "" } : { type: "after", count: Number(countText) || 10 })}
                      />
                    </Field>
                    {ends.type === "on" && (
                      <Field label={tr("Last date")} htmlFor="task-ends-on">
                        <Input id="task-ends-on" type="date" min={date} value={ends.date} onChange={(e) => setEnds({ type: "on", date: e.target.value })} />
                      </Field>
                    )}
                    {ends.type === "after" && (
                      <Field label={tr("Times")} htmlFor="task-ends-after">
                        <Input id="task-ends-after" type="number" inputMode="numeric" min={1} max={999} value={countText} onChange={(e) => setCountText(e.target.value)} />
                      </Field>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {formError && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{formError}</p>}

          <DialogFooter>
            {task && (
              <Button type="button" variant="ghost" className="text-red-700 hover:bg-red-50 sm:mr-auto dark:text-red-300 dark:hover:bg-red-950/50" onClick={() => {
                setOpen(false);
                void deleteTask(task.id);
              }}>
                {tr("Delete to-do")}
              </Button>
            )}
            <DialogClose asChild>
              <Button type="button" variant="outline">{tr("Cancel")}</Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>{submitting ? tr("Saving…") : editing ? tr("Save changes") : tr("Add to-do")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
