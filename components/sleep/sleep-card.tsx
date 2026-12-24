"use client";

import * as React from "react";
import { Moon, Plus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionError } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { hm, shortTime, type SleepDay, type SleepEntry } from "@/lib/sleep";
import { SleepDialog } from "./sleep-dialog";
import { SleepRing } from "./sleep-ring";
import { tr } from "@/lib/i18n";

export function SleepIcon({ large }: { large?: boolean }) {
  return (
    <span className={cn("flex items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300", large ? "h-11 w-11" : "h-9 w-9")}>
      <Moon className={large ? "h-5 w-5" : "h-4 w-4"} aria-hidden />
    </span>
  );
}

export function SleepKindTag({ kind }: { kind: SleepEntry["kind"] }) {
  return (
    <span className={cn(
      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
      kind === "Night" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    )}>
      {kind === "Night" ? tr("Night") : tr("Nap")}
    </span>
  );
}

/** Sleep on the Today page: the day's total against the goal, each sleep logged, and a button to log another. */
export function SleepCard({ date }: { date: string }) {
  const [day, setDay] = React.useState<SleepDay>();
  const [failed, setFailed] = React.useState(false);
  const [dialog, setDialog] = React.useState<{ entry: SleepEntry | null } | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setDay(undefined);
    api.get<SleepDay>(`/sleep?date=${date}`).then((d) => !cancelled && (setDay(d), setFailed(false)), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [date]);

  if (failed && !day) return <SectionError title={tr("Sleep")} />;
  if (!day) return <SleepCardSkeleton />;

  const full = day.entries.length >= day.maxEntries;
  const remove = async (e: SleepEntry) => {
    setBusy(true);
    try {
      setDay(await api.del<SleepDay>(`/sleep/entries/${e.id}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : tr("Couldn’t remove that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const left = day.goalMinutes - day.totalMinutes;
  const pct = Math.round((day.totalMinutes / day.goalMinutes) * 100);
  let headline: string;
  let sub: string;
  if (!day.entries.length) {
    headline = tr("No sleep logged yet");
    sub = day.isToday ? tr("How long did you sleep last night?") : tr("Nothing logged for that day.");
  } else {
    const night = day.nightMinutes ? (day.isToday ? tr("{length} last night", { length: hm(day.nightMinutes) }) : tr("{length} at night", { length: hm(day.nightMinutes) })) : null;
    const naps = day.napMinutes ? tr("{length} of naps", { length: hm(day.napMinutes) }) : null;
    const slept = night && naps ? tr("{night} plus {naps}", { night, naps }) : (night ?? naps ?? "");
    const against = left === 0 ? tr("Right on your goal.") : left < 0 ? tr("{length} over your goal.", { length: hm(-left) }) : tr("{length} short.", { length: hm(left) });
    headline = left <= 0 ? tr("Goal met") : tr("{pct}% of your goal", { pct });
    sub = tr("{slept}. {against}", { slept, against });
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SleepIcon />
          <h2 className="text-lg font-semibold">{tr("Sleep")}</h2>
        </div>
        <span className="text-sm text-muted-foreground">{tr("Goal {length}", { length: hm(day.goalMinutes) })}</span>
      </div>

      <div className="flex items-center gap-4">
        <SleepRing totalMinutes={day.totalMinutes} goalMinutes={day.goalMinutes} />
        <div className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
          <p className="font-semibold text-foreground">{headline}</p>
          <p className="mt-1">{sub}</p>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {day.isToday ? tr("Today") : tr("That day")} · {tr("{n} of {max} sleeps", { n: day.entries.length, max: day.maxEntries })}
        </p>
        {day.entries.length > 0 && (
          <ul className="divide-y border-t" aria-label={tr("Sleeps logged")}>
            {day.entries.map((e) => {
              const what = e.start && e.end ? `${shortTime(e.start)} – ${shortTime(e.end)}` : null;
              return (
                <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                  <button type="button" onClick={() => setDialog({ entry: e })} aria-label={e.kind === "Nap" ? tr("Change nap, {length}", { length: hm(e.minutes) }) : tr("Change night, {length}", { length: hm(e.minutes) })}
                    className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="w-12 shrink-0"><SleepKindTag kind={e.kind} /></span>
                    <span className="flex min-w-0 flex-col">
                      <span className="whitespace-nowrap font-semibold tabular-nums">{hm(e.minutes)}</span>
                      <span className="truncate whitespace-nowrap text-xs tabular-nums text-muted-foreground">{what ?? tr("Logged as a length")}</span>
                    </span>
                  </button>
                  <button type="button" aria-label={e.kind === "Nap" ? tr("Remove nap, {length}", { length: hm(e.minutes) }) : tr("Remove night, {length}", { length: hm(e.minutes) })} disabled={busy} onClick={() => void remove(e)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <button type="button" disabled={full} onClick={() => setDialog({ entry: null })}
          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border bg-secondary text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45 disabled:hover:bg-secondary">
          <Plus className="h-4 w-4" aria-hidden />
          {tr("Log sleep")}
        </button>
        {full && <p className="mt-2 text-center text-[13px] text-muted-foreground">{day.isToday ? tr("{max} sleeps logged today. Change one to fix it.", { max: day.maxEntries }) : tr("{max} sleeps logged that day. Change one to fix it.", { max: day.maxEntries })}</p>}
      </div>

      <SleepDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} day={day} entry={dialog?.entry ?? null}
        onSaved={(d) => (setDay(d), setDialog(null))} />
    </Card>
  );
}

export function SleepCardSkeleton() {
  return (
    <Card className="flex flex-col gap-4" aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading sleep…")}</span>
      <div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-5 w-20" /></div>
      <div className="flex items-center gap-4"><Skeleton className="h-[120px] w-[120px] rounded-full" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div></div>
      <Skeleton className="h-10 rounded-xl" />
    </Card>
  );
}
