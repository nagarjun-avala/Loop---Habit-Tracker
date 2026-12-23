"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { addDaysISO } from "@/lib/calendar";
import { formatWeekdayLong } from "@/lib/format";
import { MAX_FOCUS, type ReviewFocus } from "@/lib/review";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

/** One thing to focus on this week. It can be written from last week's review or this week's; older reviews show what it was. */
export function FocusCard({ focus, className }: { focus: ReviewFocus; className?: string }) {
  const [saved, setSaved] = React.useState(focus.text ?? "");
  const [text, setText] = React.useState(focus.text ?? "");
  const [state, setState] = React.useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = React.useState<string>();
  const id = React.useId();
  const shell = cn("scroll-mt-24 border-accent-border bg-accent px-5 md:px-7", className);

  if (!focus.editable) {
    if (!focus.text) return null;
    return (
      <Card id="focus" className={shell}>
        <h2 className="text-xl font-semibold">{tr("Focus that week")}</h2>
        <p className="mt-2 whitespace-pre-line break-words">{focus.text}</p>
      </Card>
    );
  }

  const value = text.trim();
  const save = async () => {
    setState("saving");
    setError(undefined);
    try {
      await api.put(`/review/${focus.week}`, { focus: value });
      setSaved(value);
      setState("saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Couldn’t save your focus. Try again."));
      setState("idle");
    }
  };

  const lastDay = formatWeekdayLong(addDaysISO(focus.week, 6));
  return (
    <Card id="focus" className={shell}>
      <h2 className="text-xl font-semibold"><label htmlFor={id}>{tr("One focus for this week")}</label></h2>
      <p className="mt-1 break-words text-sm text-accent-foreground">{focus.before ? tr("Last week you wrote: “{text}”", { text: focus.before }) : tr("Small and specific works best.")}</p>
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (value !== saved && state !== "saving") void save();
        }}
      >
        <textarea
          id={id}
          value={text}
          rows={3}
          maxLength={MAX_FOCUS}
          placeholder={tr("e.g. Meditate right after brushing")}
          aria-invalid={!!error}
          onChange={(e) => {
            setText(e.target.value);
            setState((s) => (s === "saved" ? "idle" : s));
          }}
          className="w-full resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-[15px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-red-500"
        />
        {error && <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">{error}</p>}
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm text-accent-foreground" aria-live="polite">
            {state === "saved" ? (saved ? tr("Saved. It’s on Today until {weekday}.", { weekday: lastDay }) : tr("Removed from Today.")) : tr("Shows on Today until {weekday}", { weekday: lastDay })}
          </p>
          <Button type="submit" disabled={state === "saving" || value === saved}>{state === "saving" ? tr("Saving…") : tr("Save")}</Button>
        </div>
      </form>
    </Card>
  );
}
