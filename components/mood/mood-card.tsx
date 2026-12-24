"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionError, SectionNote } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { addDaysISO } from "@/lib/calendar";
import { formatClock, formatRegion } from "@/lib/format";
import { MOOD_PAST_DAYS, moodName, tagLabel, TELE_MANAS, type MoodDay, type MoodEntry } from "@/lib/mood";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { MoodDialog } from "./mood-dialog";
import { MoodFace, MoodFaces, MoodIcon } from "./mood-face";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

/** For this long after a tap, tapping another face changes that check-in instead of adding a second one. */
const FIX_MS = 2 * 60 * 1000;

/** What a check-in is about and its note, on one line. */
function details(e: MoodEntry) {
  return [e.tags.map(tagLabel).filter(Boolean).join(", "), e.note && `“${e.note}”`].filter(Boolean).join(" · ");
}

/** Mood on the Today page: five faces where one tap saves, and the day's check-ins. Give it `key={date}`, so each day starts fresh. */
export function MoodCard({ date, today, className }: { date: string; today: string; className?: string }) {
  const [day, setDay] = React.useState<MoodDay>();
  const [failed, setFailed] = React.useState(false);
  const [editing, setEditing] = React.useState<MoodEntry | null>(null);
  /** The check-in made a moment ago, while a second tap still means "I meant this one". */
  const [fresh, setFresh] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    api.get<MoodDay>(`/mood?date=${date}`).then((d) => !cancelled && (setDay(d), setFailed(false)), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [date]);

  React.useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(null), FIX_MS);
    return () => clearTimeout(t);
  }, [fresh]);

  if (failed && !day) return <SectionError title={tr("Mood")} />;
  if (!day) return <MoodCardSkeleton className={className} />;

  const canLog = date >= addDaysISO(today, -MOOD_PAST_DAYS);
  if (!canLog && !day.entries.length) return <SectionNote title={tr("Mood")}>{tr("Nothing was logged, and this day is too long ago to add a mood.")}</SectionNote>;
  const full = day.entries.length >= day.maxEntries;
  const last = day.entries.find((e) => e.id === fresh);

  const run = async (change: () => Promise<MoodDay>, problem: string) => {
    setBusy(true);
    try {
      const next = await change();
      setDay(next);
      return next;
    } catch (err) {
      notify(err instanceof Error ? err.message : problem);
    } finally {
      setBusy(false);
    }
  };
  const pick = async (level: number) => {
    if (busy || last?.level === level) return;
    const known = new Set(day.entries.map((e) => e.id));
    const next = await run(
      () => (last ? api.patch<MoodDay>(`/mood/entries/${last.id}`, { level }) : api.post<MoodDay>("/mood/entries", { level, ...(day.isToday ? {} : { date }) })),
      tr("Couldn’t save your mood. Try again.")
    );
    if (next && !last) setFresh(next.entries.find((e) => !known.has(e.id))?.id ?? null);
  };

  const others = day.entries.length > (last ? 1 : 0);
  const question = !day.isToday ? tr("How did you feel?") : others ? tr("How are you feeling now?") : tr("How are you feeling?");
  const soFar = day.mood === null ? "" : day.isToday ? tr("Day so far: {mood}", { mood: moodName(day.mood) }) : tr("That day: {mood}", { mood: moodName(day.mood) });

  return (
    <Card data-testid="mood-card" className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <MoodIcon />
          <h2 className="text-lg font-semibold">{tr("Mood")}</h2>
        </div>
        <span className="text-sm text-muted-foreground" aria-live="polite">{last ? tr("Saved") : soFar}</span>
      </div>

      {canLog && (!full || last) && (
        <div>
          <p className="mb-2 text-sm font-semibold" aria-hidden>{question}</p>
          <MoodFaces label={question} value={last?.level ?? null} onPick={(l) => void pick(l)} />
        </div>
      )}

      {last && (
        <button type="button" onClick={() => setEditing(last)}
          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border bg-secondary text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Plus className="h-4 w-4" aria-hidden />
          {tr("Add what it’s about")}
        </button>
      )}

      {day.entries.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {`${day.isToday ? tr("Today") : tr("That day")} · ${tr("{n} of {total} check-ins", { n: day.entries.length, total: day.maxEntries })}`}
          </p>
          <ul className="divide-y border-t" aria-label={tr("Moods logged")}>
            {day.entries.map((e) => {
              const name = moodName(e.level);
              const when = e.time ? formatClock(e.time) : tr("Added later");
              const more = details(e);
              const row = (
                <>
                  <MoodFace level={e.level} className="text-rose-700 dark:text-rose-300" />
                  <span className="flex min-w-0 flex-col">
                    <span><span className="font-semibold">{name}</span> <span className="text-[13px] text-muted-foreground">{when}</span></span>
                    {more && <span className="truncate text-[13px] text-muted-foreground">{more}</span>}
                  </span>
                </>
              );
              return (
                <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                  {canLog ? (
                    <button type="button" onClick={() => setEditing(e)} aria-label={tr("Change {name}, {when}", { name, when })}
                      className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {row}
                    </button>
                  ) : (
                    <span className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5">{row}</span>
                  )}
                  <button type="button" aria-label={tr("Remove {name}, {when}", { name, when })} disabled={busy}
                    onClick={() => void run(() => api.del<MoodDay>(`/mood/entries/${e.id}`), tr("Couldn’t remove that. Try again."))}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {day.lowStretch && (
        <p className="border-t pt-3 text-[13px] text-muted-foreground">
          {tr("It’s been a hard few days. Talking to someone can help.")}
          {formatRegion() === "en-IN" && (
            <>
              {" "}
              {trx("Tele MANAS is free and open day and night: call <a>{number}</a>.", { a: (s) => <a href={`tel:${TELE_MANAS}`} className="font-semibold text-foreground underline underline-offset-2">{s}</a> }, { number: TELE_MANAS })}
            </>
          )}
        </p>
      )}

      <MoodDialog day={day} entry={editing} onOpenChange={(o) => !o && setEditing(null)} onSaved={(d) => (setDay(d), setEditing(null), setFresh(null))} />
    </Card>
  );
}

export function MoodCardSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col gap-4", className)} aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading mood…")}</span>
      <div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-5 w-16" /></div>
      <Skeleton className="h-4 w-40" />
      <div className="grid grid-cols-5 gap-1">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[62px] rounded-2xl" />)}</div>
    </Card>
  );
}
