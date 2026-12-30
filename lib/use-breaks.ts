"use client";

import * as React from "react";
import { api } from "@/lib/api";
import type { PauseDto } from "@/lib/api-types";
import { addDaysISO } from "@/lib/calendar";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import { useApi } from "@/lib/use-api";
import { tr } from "@/lib/i18n";

/** The breaks that haven't ended, soonest first, and what can be done with them. Each change re-reads today's habits. */
export function useBreaks() {
  const { today, syncToday } = useHabits();
  const [reads, setReads] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const { data } = useApi<{ pauses: PauseDto[] }>(today ? "/me/pauses" : null, `${today}|${reads}`);
  const breaks = data?.pauses ?? [];

  const changed = React.useCallback(() => {
    setReads((n) => n + 1);
    void syncToday();
  }, [syncToday]);

  /** Ends a break under way, or cancels one still to come. */
  const end = async (id: string) => {
    setBusy(true);
    try {
      await api.del(`/me/pauses/${id}`);
      changed();
    } catch (e) {
      notify(e instanceof Error ? e.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const current = breaks.find((p) => p.from <= today && p.to >= today);
  return { breaks, current, today, changed, end, busy };
}

/** The first day from `today` on that no break covers: where a new one starts. */
export const firstFreeDay = (today: string, breaks: PauseDto[]) => breaks.reduce((day, p) => (p.from <= day && p.to >= day ? addDaysISO(p.to, 1) : day), today);
