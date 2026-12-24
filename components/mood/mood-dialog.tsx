"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/calendar";
import { formatClock } from "@/lib/format";
import { MAX_MOOD_NOTE, MAX_MOOD_TAGS, MOOD_TAG_KEYS, MOOD_TAGS, type MoodDay, type MoodEntry } from "@/lib/mood";
import { cn } from "@/lib/utils";
import { MoodFaces } from "./mood-face";
import { tr } from "@/lib/i18n";

interface MoodDialogProps {
  day: MoodDay;
  /** The check-in being changed; null keeps the dialog closed. */
  entry: MoodEntry | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (day: MoodDay) => void;
}

/** Change one check-in: the face, what it's about and a note. */
export function MoodDialog({ day, entry, onOpenChange, onSaved }: MoodDialogProps) {
  return (
    <Dialog open={!!entry} onOpenChange={onOpenChange}>
      <DialogContent>{entry && <MoodForm key={entry.id} day={day} entry={entry} onSaved={onSaved} onCancel={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function MoodForm({ day, entry, onSaved, onCancel }: { day: MoodDay; entry: MoodEntry; onSaved: (d: MoodDay) => void; onCancel: () => void }) {
  const [level, setLevel] = React.useState(entry.level);
  const [tags, setTags] = React.useState<string[]>(entry.tags);
  const [note, setNote] = React.useState(entry.note ?? "");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const id = React.useId();

  const title = day.isToday ? tr("How are you feeling?") : tr("How did you feel?");
  const full = tags.length >= MAX_MOOD_TAGS;
  const toggle = (tag: string) => setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await api.patch<MoodDay>(`/mood/entries/${entry.id}`, { level, tags, note: note.trim() || null }));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <DialogDescription>{entry.time ? `${formatShortDate(day.date)}, ${formatClock(entry.time)}` : formatShortDate(day.date)}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-5">
        <MoodFaces label={title} value={level} onPick={setLevel} />

        <div role="group" aria-labelledby={`${id}-tags`}>
          <p id={`${id}-tags`} className="text-[15px] font-semibold">
            {tr("What’s it about?")}{" "}<span className="text-sm font-normal text-muted-foreground">{tr("Optional, up to {n}", { n: MAX_MOOD_TAGS })}</span>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {MOOD_TAG_KEYS.map((tag) => {
              const on = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(tag)}
                  className={cn(
                    "min-h-9 rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45",
                    on
                      ? "border-rose-600 bg-rose-100 font-semibold text-rose-700 dark:border-rose-400 dark:bg-rose-950 dark:text-rose-300"
                      : "text-muted-foreground enabled:hover:bg-muted"
                  )}
                >
                  {tr(MOOD_TAGS[tag])}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-note`} className="text-[15px] font-semibold">
            {tr("Note")}{" "}<span className="text-sm font-normal text-muted-foreground">{tr("Optional")}</span>
          </label>
          <textarea
            id={`${id}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MAX_MOOD_NOTE}
            rows={2}
            aria-describedby={`${id}-count`}
            className="mt-2 w-full resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p id={`${id}-count`} className="mt-1 flex justify-between gap-3 text-[13px] text-muted-foreground">
            <span>{tr("Never shown to other people.")}</span>
            <span className="tabular-nums">{note.length} / {MAX_MOOD_NOTE}</span>
          </p>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : tr("Save")}</Button>
      </DialogFooter>
    </form>
  );
}
