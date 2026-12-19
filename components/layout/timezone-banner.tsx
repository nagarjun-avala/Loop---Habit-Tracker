"use client";

import * as React from "react";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import { useSettings } from "@/lib/settings-context";

/** "Europe/London" -> "London", "America/Argentina/Buenos_Aires" -> "Buenos Aires" */
const place = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");
/**
 * Do two zones keep the same clock? Names alone aren't enough: browsers report aliases (Chrome says "Asia/Calcutta" for
 * "Asia/Kolkata"), and zones that keep the same time all year give the same "today" anyway. Checked mid-winter, mid-summer and now.
 */
function sameClock(a: string, b: string) {
  if (a === b) return true;
  try {
    const year = new Date().getUTCFullYear();
    const at = [Date.UTC(year, 0, 15), Date.UTC(year, 6, 15), Date.now()];
    const fmt = (tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "short", timeStyle: "short", hourCycle: "h23" });
    const [fa, fb] = [fmt(a), fmt(b)];
    return at.every((t) => fa.format(t) === fb.format(t));
  } catch {
    return false;
  }
}

const keepKey = (device: string, account: string) => `loop:keep-timezone:${device}|${account}`;

/**
 * Shown when this device's time zone differs from the account's. "Today" and reminder emails follow the account's zone,
 * so it only changes when the user says so (travelling: switch; a second device or a VPN: keep).
 */
export function TimezoneBanner() {
  const { settings, status, deviceTimezone, adoptDeviceTimezone } = useSettings();
  const { syncToday } = useHabits();
  const account = settings.timezone;
  const [kept, setKept] = React.useState(true); // hidden until we've read the saved choice, so it never flashes
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!deviceTimezone || !account) return;
    try {
      setKept(localStorage.getItem(keepKey(deviceTimezone, account)) === "1");
    } catch {
      setKept(false);
    }
  }, [deviceTimezone, account]);

  if (status !== "ready" || !deviceTimezone || sameClock(deviceTimezone, account) || kept) return null;

  const keep = () => {
    try {
      localStorage.setItem(keepKey(deviceTimezone, account), "1");
    } catch {
      /* private mode: just hide it for now */
    }
    setKept(true);
  };

  const switchZone = async () => {
    setBusy(true);
    try {
      await adoptDeviceTimezone();
      await syncToday(); // "today" may be a different day in the new zone
    } catch {
      notify("Couldn’t change your time zone. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="region" aria-label="Time zone" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-accent-border bg-accent px-4 py-3 text-sm text-accent-foreground">
      <Globe className="h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-[14rem] flex-1">
        This device is on <span className="font-semibold">{place(deviceTimezone)}</span> time, but your days and reminders follow{" "}
        <span className="font-semibold">{place(account)}</span> time.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void switchZone()} disabled={busy} className="min-h-9 px-4 text-sm">
          {busy ? "Switching…" : `Switch to ${place(deviceTimezone)}`}
        </Button>
        <Button variant="outline" onClick={keep} disabled={busy} className="min-h-9 px-4 text-sm">
          Keep {place(account)}
        </Button>
      </div>
    </div>
  );
}
