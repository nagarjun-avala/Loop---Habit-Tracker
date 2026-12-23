"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import type { HabitDto, MonthCompletions } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { formatLongDate, formatMonth, monthGrid, shiftMonth, weekdayLabels } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HabitBadge } from "./habit-badge";
import { tr, trn } from "@/lib/i18n";

/** A month calendar for one habit: tap any day since it was created to mark it done or not done (for a habit to break: clean or slipped). */
export function HabitCalendarDialog({ habit, trigger, historyLink = true }: { habit: Habit; trigger: React.ReactNode; historyLink?: boolean }) {
  const { today, syncToday } = useHabits();
  const { user } = useAuth();
  const weekStartsOn = user?.weekStartsOn ?? 1;
  const breaking = habit.kind === "break";

  const [open, setOpen] = React.useState(false);
  const [month, setMonth] = React.useState("");
  const [data, setData] = React.useState<{ month: string; dates: Set<string>; slips: Set<string>; notes: Map<string, string> } | null>(null);
  const [startDate, setStartDate] = React.useState("");
  const [error, setError] = React.useState<string>();
  const inFlight = React.useRef(new Set<string>());

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) {
      setMonth(today.slice(0, 7));
      setData(null);
      setError(undefined);
    }
  };

  React.useEffect(() => {
    if (!open || !month) return;
    let cancelled = false;
    setError(undefined);
    api
      .get<MonthCompletions>(`/habits/${habit.id}/completions?month=${month}`)
      .then((r) => {
        if (cancelled) return;
        setData({ month: r.month, dates: new Set(r.dates), slips: new Set(r.slips ?? []), notes: new Map((r.notes ?? []).map((n) => [n.date, n.text])) });
        setStartDate(r.startDate);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [open, month, habit.id]);

  const ready = data?.month === month;

  const toggle = async (date: string) => {
    if (!ready || !data || inFlight.current.has(date)) return;
    inFlight.current.add(date);
    // for a habit to break, a tap toggles a slip: a slipped day is not clean, an unslipped one is
    const next = breaking ? data.slips.has(date) : !data.dates.has(date);
    const set = (on: boolean) =>
      setData((d) => {
        if (!d || d.month !== month) return d;
        const dates = new Set(d.dates);
        const slips = new Set(d.slips);
        if (on) dates.add(date);
        else dates.delete(date);
        if (breaking && on) slips.delete(date);
        else if (breaking) slips.add(date);
        return { ...d, dates, slips };
      });
    set(next);
    try {
      if (breaking) {
        if (next) await api.del<HabitDto>(`/habits/${habit.id}/slips/${date}`);
        else await api.put<HabitDto>(`/habits/${habit.id}/slips/${date}`);
      } else if (next) await api.put<HabitDto>(`/habits/${habit.id}/completions/${date}`);
      else await api.del<HabitDto>(`/habits/${habit.id}/completions/${date}`);
      void syncToday(); // the streak shown elsewhere has changed
    } catch (e) {
      set(!next);
      notify(e instanceof Error ? e.message : tr("Couldn’t update that day. Try again."));
    } finally {
      inFlight.current.delete(date);
    }
  };

  const prevDisabled = !startDate || shiftMonth(month, -1) < startDate.slice(0, 7);
  const nextDisabled = !month || month >= today.slice(0, 7);
  const count = ready && data ? data.dates.size : 0;
  const slipCount = ready && data ? data.slips.size : 0;
  const monthName = month ? formatMonth(month).split(" ")[0] : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 pr-8">
            <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} size="sm" breaking={breaking} />
            <span className="min-w-0 break-words">{habit.name}</span>
          </DialogTitle>
          <DialogDescription>{breaking ? tr("Every day is clean unless you slipped. Tap a day to log or undo a slip.") : tr("Tap a day to mark it done or not done.")}</DialogDescription>
        </DialogHeader>

        <div className="mb-3 flex items-center justify-between">
          <Button variant="ghost" size="icon" aria-label={tr("Previous month")} disabled={prevDisabled} onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </Button>
          <p className="font-display text-lg font-semibold" aria-live="polite">{month ? formatMonth(month) : ""}</p>
          <Button variant="ghost" size="icon" aria-label={tr("Next month")} disabled={nextDisabled} onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            <ChevronRight className="h-5 w-5" aria-hidden />
          </Button>
        </div>

        {error ? (
          <p role="alert" className="py-8 text-center text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load this month. {error}", { error })}</p>
        ) : (
          <div aria-busy={!ready}>
            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
              {weekdayLabels(weekStartsOn).map((l) => <span key={l}>{l}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {(month ? monthGrid(month, weekStartsOn) : []).map((date, i) => {
                if (!date) return <span key={`blank-${i}`} />;
                const isDone = ready && !!data?.dates.has(date);
                const isSlip = breaking && ready && !!data?.slips.has(date);
                const note = ready ? data?.notes.get(date) : undefined;
                const unavailable = date > today || date < startDate;
                return (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={breaking ? isSlip : isDone}
                    aria-label={`${formatLongDate(date)}: ${breaking ? (isSlip ? tr("slipped") : isDone ? tr("clean") : tr("not tracked")) : isDone ? tr("done") : tr("not done")}${note ? `, ${tr("has a note")}` : ""}`}
                    title={note}
                    disabled={!ready || unavailable}
                    onClick={() => void toggle(date)}
                    className={cn(
                      "relative flex h-10 items-center justify-center rounded-xl text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isDone ? "bg-primary font-semibold text-primary-foreground" : isSlip ? "bg-red-600 font-semibold text-white dark:bg-red-500" : "border bg-card hover:bg-muted",
                      date === today && !isDone && !isSlip && "border-foreground",
                      (unavailable || !ready) && "cursor-not-allowed opacity-30 hover:bg-card"
                    )}
                  >
                    {Number(date.slice(8))}
                    {note && <span aria-hidden className={cn("absolute bottom-1 h-1 w-1 rounded-full", isDone ? "bg-primary-foreground" : isSlip ? "bg-white" : "bg-primary")} />}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-muted-foreground">
                {!ready
                  ? tr("Loading…")
                  : breaking
                    ? trn(slipCount, "{count} clean, {n} slip in {month}", "{count} clean, {n} slips in {month}", { count, month: monthName })
                    : trn(count, "{n} day done in {month}", "{n} days done in {month}", { month: monthName })}
              </p>
              {historyLink && (
                <Link href={`/habits/${habit.id}`} className="rounded-sm font-medium text-success hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {tr("Stats and full history")}
                </Link>
              )}
            </div>
            {ready && data && data.notes.size > 0 && (
              <section aria-label={tr("Notes this month")} className="mt-4 border-t pt-3">
                <h3 className="mb-2 text-sm font-semibold">{tr("Notes")}</h3>
                <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto text-sm">
                  {[...data.notes].map(([date, text]) => (
                    <li key={date}>
                      <span className="font-medium">{formatLongDate(date)}</span>
                      <p className="whitespace-pre-line break-words text-muted-foreground">{text}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
