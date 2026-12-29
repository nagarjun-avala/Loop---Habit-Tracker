"use client";

import * as React from "react";
import { api } from "@/lib/api";
import type { MeDto } from "@/lib/api-types";
import { notify } from "@/lib/notify";
import { regionOf, setFormatPrefs, type RegionTag, type TimeFormat } from "@/lib/format";
import { tr } from "@/lib/i18n";

export interface Settings {
  name: string;
  timezone: string;
  reminderEnabled: boolean;
  /** "HH:mm" */
  reminderTime: string;
  /** How dates, times and numbers look (en-IN, en-US, ...). */
  locale: RegionTag;
  /** The clock; null follows the region. */
  timeFormat: TimeFormat | null;
  /** Mood shows on Today and Analytics. */
  moodEnabled: boolean;
  /** Period shows on Today and Analytics. Off until turned on in Settings, which saves it through /period. */
  periodEnabled: boolean;
  /** "Your week" shows on Today at the start of a new week. */
  reviewOnToday: boolean;
  /** The weekly review by email. */
  reviewEmail: boolean;
}

export type LoadStatus = "loading" | "ready" | "error";
type Editable = Partial<Pick<Settings, "name" | "reminderEnabled" | "reminderTime" | "locale" | "timeFormat" | "moodEnabled" | "reviewOnToday" | "reviewEmail">>;

interface SettingsContextValue {
  settings: Settings;
  status: LoadStatus;
  reload: () => Promise<void>;
  update: (patch: Editable) => void;
  /** Period tracking was turned on or off (already saved). */
  setPeriodEnabled: (on: boolean) => void;
  /** Save any edit still waiting for the typing pause right away (call before signing out). */
  flush: () => Promise<void>;
  /** This device's IANA time zone ("" until known). May differ from the account's when travelling or on a second device. */
  deviceTimezone: string;
  /** Move the account to this device's time zone. */
  adoptDeviceTimezone: () => Promise<void>;
}

const DEFAULTS: Settings = { name: "", timezone: "Asia/Kolkata", reminderEnabled: true, reminderTime: "20:00", locale: "en-IN", timeFormat: null, moodEnabled: true, periodEnabled: false, reviewOnToday: true, reviewEmail: false };
const SettingsContext = React.createContext<SettingsContextValue | null>(null);

const fromMe = (me: MeDto): Settings => ({
  name: me.name ?? "",
  timezone: me.timezone,
  reminderEnabled: me.reminderEnabled,
  reminderTime: me.reminderTime,
  locale: regionOf(me.locale),
  timeFormat: me.timeFormat ?? null,
  moodEnabled: me.moodEnabled !== false,
  periodEnabled: me.periodEnabled === true,
  reviewOnToday: me.reviewOnToday !== false,
  reviewEmail: me.reviewEmail === true,
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<Settings>(DEFAULTS);
  const [status, setStatus] = React.useState<LoadStatus>("loading");
  const pending = React.useRef<Editable>({});
  // formatters read these (lib/format.ts); before the first load, AuthProvider has already set them from the signed-in user
  if (status === "ready") setFormatPrefs(settings.locale, settings.timeFormat);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = React.useCallback(async () => {
    setStatus("loading");
    try {
      // The account's time zone decides what "today" is. It is NOT copied from this device on every load, or a phone and laptop
      // in different zones (or a VPN) would keep flipping it; the app asks first instead (TimezoneBanner).
      const me = await api.get<MeDto>("/me");
      setSettings(fromMe(me));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  // Sends edits still waiting for the typing pause. keepalive lets the request finish while the tab is closing.
  const send = React.useCallback((keepalive = false): Promise<void> => {
    clearTimeout(timer.current);
    const body = pending.current;
    if (Object.keys(body).length === 0) return Promise.resolve();
    pending.current = {};
    return api.patch("/me", body, { keepalive }).then(
      () => undefined,
      () => notify(tr("Couldn’t save your settings. Check your connection."))
    );
  }, []);

  const update = React.useCallback(
    (patch: Editable) => {
      setSettings((s) => ({ ...s, ...patch }));
      pending.current = { ...pending.current, ...patch };
      clearTimeout(timer.current);
      // wait for a pause in typing so one edit is one request
      timer.current = setTimeout(() => void send(), 400);
    },
    [send]
  );

  const setPeriodEnabled = React.useCallback((on: boolean) => setSettings((s) => ({ ...s, periodEnabled: on })), []);
  const flush = React.useCallback(() => send(), [send]);

  // Don't lose an edit made just before closing or reloading the tab, switching apps on a phone, or leaving the app.
  React.useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void send(true);
    const onPageHide = () => void send(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void send(true);
    };
  }, [send]);

  const [deviceTimezone, setDeviceTimezone] = React.useState("");
  React.useEffect(() => setDeviceTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""), []);

  const adoptDeviceTimezone = React.useCallback(async () => {
    if (!deviceTimezone) return;
    const me = await api.patch<MeDto>("/me", { timezone: deviceTimezone });
    setSettings((s) => ({ ...s, timezone: me.timezone }));
  }, [deviceTimezone]);

  const value = React.useMemo(
    () => ({ settings, status, reload, update, setPeriodEnabled, flush, deviceTimezone, adoptDeviceTimezone }),
    [settings, status, reload, update, setPeriodEnabled, flush, deviceTimezone, adoptDeviceTimezone]
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = React.useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
