// How dates, times and numbers look, from the account's region and clock (Settings → Language and region).
// One place for every formatter, so nothing hard-wires "en-GB" or AM/PM. Dates are also in the app's language.
// The preferences live in this module so plain helpers (not only components) can read them; SettingsProvider sets them.

import { currentLanguage, msg } from "@/lib/i18n";

export const REGIONS = [
  { tag: "en-IN", name: msg("India") },
  { tag: "en-US", name: msg("United States") },
  { tag: "en-GB", name: msg("United Kingdom") },
  { tag: "en-CA", name: msg("Canada") },
  { tag: "en-AU", name: msg("Australia") },
  { tag: "en-IE", name: msg("Ireland") },
  { tag: "en-NZ", name: msg("New Zealand") },
  { tag: "en-SG", name: msg("Singapore") },
  { tag: "en-ZA", name: msg("South Africa") },
] as const;
export type RegionTag = (typeof REGIONS)[number]["tag"];
export type TimeFormat = "12h" | "24h";
export const DEFAULT_REGION: RegionTag = "en-IN";

const isRegion = (t: string): t is RegionTag => REGIONS.some((r) => r.tag === t);
/** Same rule as the server: "en" (older accounts) is India; a browser tag maps by its country. */
export function regionOf(tag: string | null | undefined): RegionTag {
  const country = tag?.replace("_", "-").split("-").find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p))?.toUpperCase();
  const candidate = country ? `en-${country}` : "";
  return isRegion(candidate) ? candidate : DEFAULT_REGION;
}

export const regionUses24h = (region: RegionTag) =>
  new Intl.DateTimeFormat(region, { hour: "numeric" }).resolvedOptions().hourCycle?.startsWith("h2") ?? false;
/** US and Canada write the month before the day ("Dec 20"); the rest "20 Dec". */
export const monthFirst = (region: RegionTag) => region === "en-US" || region === "en-CA";

let prefs = { region: DEFAULT_REGION as RegionTag, clock24: false, key: `${DEFAULT_REGION}|` };

/** Called by SettingsProvider whenever the account's settings load or change. Returns whether anything changed. */
export function setFormatPrefs(locale: string | null | undefined, timeFormat: TimeFormat | null | undefined): boolean {
  const region = regionOf(locale);
  const key = `${region}|${timeFormat ?? ""}`;
  if (key === prefs.key) return false;
  prefs = { region, clock24: timeFormat ? timeFormat === "24h" : regionUses24h(region), key };
  return true;
}
export const formatRegion = () => prefs.region;
/** The region with the app's language, for names of days and months: "hi-IN". Hindi and Telugu write the day first everywhere. */
const dateLocale = () => (currentLanguage() === "en" ? prefs.region : `${currentLanguage()}-IN-u-nu-latn`);
const monthLeads = () => currentLanguage() === "en" && monthFirst(prefs.region);
export const uses24h = () => prefs.clock24;

/** "19:05" → "7:05 PM", or "19:05" on a 24-hour clock. */
export function formatClock(hhmm: string, clock24 = prefs.clock24): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  const mm = String(m).padStart(2, "0");
  return clock24 ? `${String(h).padStart(2, "0")}:${mm}` : `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/** "11:15pm" or "23:15", for tight rows. */
export const formatClockShort = (hhmm: string) => (prefs.clock24 ? formatClock(hhmm) : formatClock(hhmm).replace(" AM", "am").replace(" PM", "pm"));

/** Axis label for a whole hour: "6a", "12p", or "06" on a 24-hour clock. */
export const formatHourTick = (hour: number) => (prefs.clock24 ? String(hour).padStart(2, "0") : `${hour % 12 || 12}${hour < 12 ? "a" : "p"}`);

/** Axis label for a whole hour, longer: "9 PM" or "21:00". */
export const formatHour = (hour: number) => (prefs.clock24 ? `${String(hour).padStart(2, "0")}:00` : `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`);

/** A wall-clock time of a real instant (an ISO string), in this browser's zone. */
export const formatInstantTime = (iso: string) => {
  const d = new Date(iso);
  return formatClock(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
};

const utc = (date: string) => new Date(`${date.length === 7 ? `${date}-01` : date}T00:00:00Z`);
const fmt = (date: string, opts: Intl.DateTimeFormatOptions) => utc(date).toLocaleDateString(dateLocale(), { ...opts, timeZone: "UTC" });

/** "Sunday 20 December" (day-first regions) or "Sunday, December 20" (US, Canada). */
export const formatLongDate = (date: string) => {
  const s = fmt(date, { weekday: "long", day: "numeric", month: "long" });
  return monthLeads() ? s : s.replace(",", "");
};
/** A real instant's local date, long: "Sunday 20 December". */
export const formatTodayLabel = (d: Date) => {
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return formatLongDate(iso);
};
/** "Sun 20 Dec" or "Sun Dec 20" */
export const formatShortDate = (date: string) => fmt(date, { weekday: "short", day: "numeric", month: "short" }).replace(/,/g, "");
/** "20 Dec 2026" or "Dec 20, 2026" */
export const formatDay = (date: string) =>
  monthLeads() || currentLanguage() === "en" ? fmt(date, { day: "numeric", month: "short", year: "numeric" }) : `${formatDayMonth(date)} ${date.slice(0, 4)}`;
/** "20 Dec" or "Dec 20" */
export const formatDayMonth = (date: string) => fmt(date, { day: "numeric", month: "short" });
/** "December 2026" */
export const formatMonth = (month: string) => fmt(month, { month: "long", year: "numeric" });
/** "Dec" */
export const formatMonthShort = (month: string) => fmt(month, { month: "short" });
/** "Sun" */
export const formatWeekdayShort = (date: string) => fmt(date, { weekday: "short" });
/** "Sunday" */
export const formatWeekdayLong = (date: string) => fmt(date, { weekday: "long" });
/** "S", for narrow columns */
export const formatWeekdayNarrow = (date: string) => fmt(date, { weekday: "narrow" });

// 1 January 2023 was a Sunday
const weekdayDate = (weekday: number) => `2023-01-0${(weekday % 7) + 1}`;
/** 0 → "Sunday" */
export const weekdayName = (weekday: number) => formatWeekdayLong(weekdayDate(weekday));
/** 0 → "Sun" */
export const weekdayShort = (weekday: number) => formatWeekdayShort(weekdayDate(weekday));
/** 0 → "S" */
export const weekdayNarrow = (weekday: number) => formatWeekdayNarrow(weekdayDate(weekday));
/** 0 → "January" */
export const monthName = (month: number) => fmt(`2023-${String(month + 1).padStart(2, "0")}`, { month: "long" });

function range(from: string, to: string, month: "short" | "long"): string {
  const f = utc(from), t = utc(to);
  const mon = (d: Date) => d.toLocaleDateString(dateLocale(), { month, timeZone: "UTC" });
  const sameMonth = f.getUTCMonth() === t.getUTCMonth();
  if (monthLeads()) {
    return sameMonth ? `${mon(f)} ${f.getUTCDate()} – ${t.getUTCDate()}` : `${mon(f)} ${f.getUTCDate()} – ${mon(t)} ${t.getUTCDate()}`;
  }
  return sameMonth ? `${f.getUTCDate()} – ${t.getUTCDate()} ${mon(t)}` : `${f.getUTCDate()} ${mon(f)} – ${t.getUTCDate()} ${mon(t)}`;
}
/** "16 – 22 Dec", "28 Nov – 4 Dec"; month first in the US: "Dec 16 – 22". */
export const formatRange = (from: string, to: string) => range(from, to, "short");
/** "16 – 22 December", for headings. */
export const formatRangeLong = (from: string, to: string) => range(from, to, "long");

/** A real instant's date ("20 Dec 2026"), in this browser's zone: for devices, deleted habits and similar. */
export const formatInstantDay = (iso: string) => {
  const d = new Date(iso);
  return formatDay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
};

/** 100000 → "1,00,000" in India, "100,000" in the US. */
export const formatNumber = (n: number, opts?: Intl.NumberFormatOptions) => n.toLocaleString(prefs.region, opts);
