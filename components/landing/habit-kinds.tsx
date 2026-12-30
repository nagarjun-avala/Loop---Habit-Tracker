"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";
import { AmountStepper } from "@/components/habits/amount-stepper";
import { HabitBadge } from "@/components/habits/habit-badge";
import { HabitCheck } from "@/components/habits/habit-check";
import { StreakDots } from "@/components/habits/streak-dots";
import { Button } from "@/components/ui/button";
import { weekdayShort } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { goalText, streakLabel } from "@/lib/schedule";
import type { Goal } from "@/lib/types";

function Kind({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-4 border-t py-7 md:grid-cols-[1fr_1.15fr] md:gap-12">
      <div>
        <h3 className="text-xl font-semibold">{title}</h3>
        <p className="mt-1.5 max-w-[46ch] text-muted-foreground">{text}</p>
      </div>
      <div className="flex min-h-[76px] flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card px-4 py-3">{children}</div>
    </div>
  );
}

const Name = ({ name, detail }: { name: string; detail: string }) => (
  <div className="min-w-[8rem] flex-1">
    <p className="font-medium">{name}</p>
    <p className="text-sm text-muted-foreground">{detail}</p>
  </div>
);

function DoIt() {
  const [done, setDone] = React.useState(true);
  const name = tr("Yoga class");
  return (
    <>
      <HabitCheck checked={done} label={done ? tr("Mark {name} incomplete", { name }) : tr("Mark {name} done", { name })} onToggle={() => setDone(!done)} />
      <Name name={name} detail={[1, 3, 5].map(weekdayShort).join(", ")} />
      <StreakDots history={[true, true, false, true, true, true, done]} />
    </>
  );
}

function CountIt() {
  const goal: Goal = { target: 30, unit: tr("reps") };
  const [amount, setAmount] = React.useState(18);
  const name = tr("Push-ups");
  return (
    <>
      <HabitBadge name={name} icon="dumbbell" color="green" />
      <Name name={name} detail={tr("Goal {goal}", { goal: goalText(goal) })} />
      <AmountStepper name={name} goal={goal} amount={amount} onChange={setAmount} />
    </>
  );
}

function TimeIt() {
  const goal: Goal = { target: 20, unit: "minutes", timed: true };
  const [seconds, setSeconds] = React.useState(12 * 60);
  const [running, setRunning] = React.useState(false);
  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((s) => Math.min(s + 1, goal.target * 60)), 1000);
    return () => clearInterval(timer);
  }, [running, goal.target]);
  const name = tr("Read##habit");
  return (
    <>
      <HabitBadge name={name} icon="book-open" color="amber" />
      <Name name={name} detail={tr("Goal {goal}", { goal: goalText(goal) })} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold tabular-nums">
        <Button variant="outline" className="min-h-9 rounded-full px-3.5 text-sm" aria-label={running ? tr("Pause {name}", { name }) : tr("Start {name}", { name })} onClick={() => setRunning(!running)}>
          {running ? <Pause className="h-3.5 w-3.5 fill-current" aria-hidden /> : <Play className="h-3.5 w-3.5 fill-current" aria-hidden />}
          {running ? tr("Pause") : tr("Start")}
        </Button>
        <span aria-hidden className="h-2 w-14 overflow-hidden rounded-full bg-track sm:w-20">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(seconds / (goal.target * 60)) * 100}%` }} />
        </span>
        <span className="whitespace-nowrap">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} / {goalText(goal)}</span>
      </div>
    </>
  );
}

function BreakIt() {
  const name = tr("No phone in bed");
  return (
    <>
      <HabitBadge name={name} icon={null} color="teal" breaking />
      <Name name={name} detail={tr("Clean today")} />
      <StreakDots slips history={Array<boolean>(7).fill(true)} />
      <span className="text-sm font-semibold text-success">{streakLabel({ kind: "break", streak: 19, streakUnit: "day" })}</span>
    </>
  );
}

/** The four kinds of habit, each as it looks in the app. */
export function HabitKinds() {
  return (
    <div className="mt-8 border-b">
      <Kind title={tr("Do it")} text={tr("Every day, on certain days, or a few times a week. Rest days never break a streak.")}><DoIt /></Kind>
      <Kind title={tr("Count it")} text={tr("Set a number and add to it through the day.")}><CountIt /></Kind>
      <Kind title={tr("Time it##habit")} text={tr("Start the timer, put the phone down. Loop ticks it off when the time is up.")}><TimeIt /></Kind>
      <Kind title={tr("Break it")} text={tr("For the ones you want to stop. Every day counts as clean until you say you slipped.")}><BreakIt /></Kind>
    </div>
  );
}
