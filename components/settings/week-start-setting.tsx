"use client";

import * as React from "react";
import { Field } from "@/components/ui/field";
import { useAuth } from "@/lib/auth-context";
import { useHabits } from "@/lib/habits-context";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { tr } from "@/lib/i18n";
import { weekdayName } from "@/lib/format";

/**
 * The first day of the week. It decides where "N a week" habits start counting again, how the weekday picker, calendar and
 * weekly analytics are laid out, so the list and the account are re-read after a change.
 */
export function WeekStartSetting() {
  const { user, refreshUser } = useAuth();
  const { syncToday } = useHabits();
  const [value, setValue] = React.useState<number | null>(null);
  const shown = value ?? user?.weekStartsOn ?? 1;

  const change = async (day: number) => {
    const before = shown;
    setValue(day);
    try {
      await api.patch("/me", { weekStartsOn: day });
      await Promise.all([refreshUser(), syncToday()]);
      setValue(null);
    } catch {
      setValue(before);
      notify(tr("Couldn’t save your settings. Check your connection."));
    }
  };

  return (
    <Field label={tr("Week starts on")} htmlFor="week-start" className="mt-4 max-w-xs">
      <select
        id="week-start"
        value={shown}
        disabled={!user}
        onChange={(e) => void change(Number(e.target.value))}
        className="h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <option key={d} value={d}>
            {weekdayName(d)}
          </option>
        ))}
      </select>
    </Field>
  );
}
