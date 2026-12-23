"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { PauseDto } from "@/lib/api-types";
import { addDaysISO, formatRange, formatShortDate } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { tr } from "@/lib/i18n";

/**
 * A break from every habit (a holiday, being ill). Each day in it counts as skipped: nothing is expected, streaks are kept and no
 * reminder is sent. Doing a habit anyway still counts.
 */
export function BreakSetting() {
  const { today, syncToday } = useHabits();
  const [pauses, setPauses] = React.useState<PauseDto[]>([]);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    api.get<{ pauses: PauseDto[] }>("/me/pauses").then((r) => setPauses(r.pauses), () => undefined);
  }, []);

  // start with "today to a week from now" once today is known
  React.useEffect(() => {
    if (!today) return;
    setFrom((f) => f || today);
    setTo((t) => t || addDaysISO(today, 6));
  }, [today]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!from || !to) return setError(tr("Pick the first and last day."));
    setBusy(true);
    setError(undefined);
    try {
      const p = await api.post<PauseDto>("/me/pauses", { from, to });
      setPauses((ps) => [...ps, p].sort((a, b) => a.from.localeCompare(b.from)));
      void syncToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const end = async (p: PauseDto) => {
    setBusy(true);
    try {
      await api.del(`/me/pauses/${p.id}`);
      setPauses((ps) => ps.filter((x) => x.id !== p.id));
      void syncToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {pauses.length > 0 && (
        <ul aria-label={tr("Breaks")} className="mb-4">
          {pauses.map((p) => {
            const ongoing = p.from <= today;
            return (
              <li key={p.id} className="flex items-center gap-3 border-b border-muted py-2 last:border-0">
                <p className="min-w-0 flex-1 text-base font-medium">
                  {p.from === p.to ? formatShortDate(p.from) : formatRange(p.from, p.to)}
                  {ongoing && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{tr("On a break")}</span>}
                </p>
                <Button variant="outline" className="min-h-9 shrink-0 px-4 text-sm" disabled={busy} onClick={() => void end(p)}>
                  {ongoing ? tr("End break") : tr("Cancel")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={start} noValidate className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={tr("First day")} htmlFor="break-from">
            <Input id="break-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={tr("Last day")} htmlFor="break-to">
            <Input id="break-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div>
          <Button type="submit" variant="outline" disabled={busy}>{tr("Take a break")}</Button>
        </div>
      </form>
    </>
  );
}
