"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { hm, MAX_SLEEP_GOAL, MIN_SLEEP_GOAL, type SleepDay, type SleepGoal } from "@/lib/sleep";
import { msgs, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

type Choice = "Suggested" | "My own";

/** The nightly sleep goal: Loop's suggestion from the user's age, or their own. */
export function SleepGoalSetting() {
  const [goal, setGoal] = React.useState<SleepGoal>();
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    api.get<SleepDay>("/sleep").then(setGoal, () => setFailed(true));
  }, []);

  if (failed) return <p role="alert" className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load your sleep goal. Refresh to try again.")}</p>;
  if (!goal) return <Skeleton className="h-24 rounded-2xl" />;
  return <GoalForm goal={goal} onSaved={setGoal} />;
}

function GoalForm({ goal, onSaved }: { goal: SleepGoal; onSaved: (g: SleepGoal) => void }) {
  const suggested = goal.suggestedGoalMinutes ?? 8 * 60;
  const [choice, setChoice] = React.useState<Choice>(goal.customGoalMinutes === null ? "Suggested" : "My own");
  const start = goal.customGoalMinutes ?? suggested;
  const [hours, setHours] = React.useState(String(Math.floor(start / 60)));
  const [mins, setMins] = React.useState(String(start % 60));
  const [error, setError] = React.useState<string>();
  const [saved, setSaved] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const save = async (minutes: number | null) => {
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await api.put<SleepGoal>("/sleep/goal", { goalMinutes: minutes }));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Couldn’t save. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const pick = (c: Choice) => {
    setChoice(c);
    setSaved(false);
    if (c === "Suggested" && goal.customGoalMinutes !== null) void save(null);
  };

  const saveOwn = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(hours || 0);
    const m = Number(mins || 0);
    if (!Number.isInteger(h) || !Number.isInteger(m) || m < 0 || m > 59) return setError(tr("Enter whole hours and minutes."));
    const total = h * 60 + m;
    if (total < MIN_SLEEP_GOAL || total > MAX_SLEEP_GOAL) return setError(tr("Set a goal between {min} h and {max} h.", { min: MIN_SLEEP_GOAL / 60, max: MAX_SLEEP_GOAL / 60 }));
    if (total % 15) return setError(tr("Use 15-minute steps, like 7 h 30 m."));
    void save(total);
  };

  const why = goal.suggestedGoalMinutes === null
    ? tr("Add your birth year under Body and water for a suggestion based on your age. Until then Loop uses 8 h.")
    : tr("Based on your age and the CDC’s recommended range. Loop suggests {length}.", { length: hm(goal.suggestedGoalMinutes) });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{why} {tr("A general guide, not medical advice.")}</p>
      <SegmentedControl<Choice> label={tr("Sleep goal")} value={choice} options={msgs("Suggested", "My own")} onChange={pick} className="max-w-sm" />
      {choice === "Suggested" ? (
        <p className="text-sm">{trx("<b>{length}</b> a day, naps included.", { b: (s) => <b className="font-semibold">{s}</b> }, { length: hm(suggested) })}{saved && <span className="ml-2 text-success">{tr("Saved")}</span>}</p>
      ) : (
        <form onSubmit={saveOwn} noValidate className="flex flex-wrap items-end gap-3">
          <Field label={tr("Hours")} htmlFor="goal-hours" className="w-24"><Input id="goal-hours" inputMode="numeric" value={hours} onChange={(e) => (setHours(e.target.value), setSaved(false))} /></Field>
          <Field label={tr("Minutes")} htmlFor="goal-mins" className="w-24"><Input id="goal-mins" inputMode="numeric" value={mins} onChange={(e) => (setMins(e.target.value), setSaved(false))} /></Field>
          <span className="pb-3 text-sm text-muted-foreground">{tr("Between 5 h and 12 h")}</span>
          <div className="ml-auto flex items-center gap-3">
            {saved && <span className="text-sm text-success">{tr("Saved")}</span>}
            <Button type="submit" disabled={busy}>{tr("Save")}</Button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
