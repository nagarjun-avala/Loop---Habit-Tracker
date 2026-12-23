"use client";

import Link from "next/link";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { formatClock, weekdayName } from "@/lib/format";
import { useSettings } from "@/lib/settings-context";
import { tr } from "@/lib/i18n";

/** Where the weekly review shows up: a card on Today, and an email (off until turned on). */
export function ReviewSetting() {
  const { settings, update } = useSettings();
  const { user } = useAuth();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <span className="text-base font-medium">{tr("Show it on Today")}</span>
        <Switch label={tr("Show the weekly review on Today")} checked={settings.reviewOnToday} onCheckedChange={(v) => update({ reviewOnToday: v })} />
      </div>
      <div className="mt-4 flex items-center justify-between gap-4">
        <span className="text-base font-medium">{tr("Email it to me")}</span>
        <Switch label={tr("Email me the weekly review")} checked={settings.reviewEmail} onCheckedChange={(v) => update({ reviewEmail: v })} />
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {tr("{weekday}s at {time}. Money and moods are never in the email.", { weekday: weekdayName(user?.weekStartsOn ?? 1), time: formatClock("08:00") })}
      </p>
      {settings.reviewEmail && user && !user.emailVerified && (
        <p className="mt-3 text-sm text-muted-foreground">{tr("Verify your email to start receiving it. We only send to confirmed addresses.")}</p>
      )}
      <Link href="/review" className="mt-4 inline-block rounded-md text-sm font-semibold text-success hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{tr("Open your last week →")}</Link>
    </>
  );
}
