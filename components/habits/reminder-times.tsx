"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { useSettings } from "@/lib/settings-context";
import { formatTimeInput } from "@/lib/time";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

/** Most reminder times a habit can have (the API's MAX_HABIT_REMINDERS). */
export const MAX_REMINDERS = 5;

interface ReminderTimesProps {
  /** On: the habit has its own reminder times. */
  enabled: boolean;
  onEnabledChange: (on: boolean) => void;
  /** 24-hour "HH:mm", one per row. A row can be "" while it is being typed. */
  times: string[];
  onTimesChange: (times: string[]) => void;
  /** The time a new row starts at. */
  suggested: string;
}

/** "Remind me" for one habit: up to five times a day it is emailed about, if it is still open. */
export function ReminderTimes({ enabled, onEnabledChange, times, onTimesChange, suggested }: ReminderTimesProps) {
  const { settings } = useSettings();
  const verified = useAuth().user?.emailVerified ?? true;
  const set = (i: number, value: string) => onTimesChange(times.map((t, j) => (j === i ? value : t)));
  const remove = (i: number) => {
    const next = times.filter((_, j) => j !== i);
    onTimesChange(next);
    if (next.length === 0) onEnabledChange(false);
  };
  const add = () => {
    // a free hour after the last one, so two rows don't start the same
    const last = times.filter(Boolean).at(-1);
    const hour = last ? (Number(last.slice(0, 2)) + 1) % 24 : Number(suggested.slice(0, 2));
    onTimesChange([...times, last ? `${String(hour).padStart(2, "0")}:${last.slice(3)}` : suggested]);
  };
  const onToggle = (on: boolean) => {
    onEnabledChange(on);
    if (on && times.length === 0) onTimesChange([suggested]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{tr("Remind me")}</p>
          <p className="text-sm text-muted-foreground">
            {enabled ? tr("An email at each time, if it’s still open that day. It leaves the daily reminder email.") : tr("In the daily reminder email with your other habits.")}
          </p>
        </div>
        <Switch label={tr("Remind me")} checked={enabled} onCheckedChange={onToggle} />
      </div>
      {enabled && (
        <>
          <ul className="flex flex-col gap-2" aria-label={tr("Reminder times")}>
            {times.map((t, i) => (
              <li key={i} className="flex items-center gap-2">
                <Input
                  type="time"
                  aria-label={tr("Reminder {i}", { i: i + 1 })}
                  className="max-w-[10rem]"
                  value={t}
                  onChange={(e) => set(i, e.target.value)}
                />
                {t && <span className="text-sm text-muted-foreground sm:hidden">{formatTimeInput(t)}</span>}
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10" aria-label={tr("Remove reminder {i}", { i: i + 1 })} onClick={() => remove(i)}>
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          {times.length < MAX_REMINDERS && (
            <Button type="button" variant="outline" className="min-h-10 self-start px-4" onClick={add}>
              <Plus className="h-4 w-4" aria-hidden /> {tr("Add a time")}
            </Button>
          )}
          {!settings.reminderEnabled ? (
            <p className="text-sm text-muted-foreground">
              {trx("Reminder emails are off. Turn them on in <a>Settings</a>.", { a: (s) => <Link href="/settings" className="font-semibold text-primary underline-offset-4 hover:underline">{s}</Link> })}
            </p>
          ) : (
            !verified && <p className="text-sm text-muted-foreground">{tr("Verify your email to get reminders. We only send them to confirmed addresses.")}</p>
          )}
        </>
      )}
    </div>
  );
}
