/** Dates are "YYYY-MM-DD" strings (a calendar day, no time zone); months are "YYYY-MM". */
import { formatWeekdayShort, weekdayShort } from "@/lib/format";


export function addDaysISO(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The days of a month as a flat list for a 7-column grid; leading blanks are null. */
export function monthGrid(month: string, weekStartsOn: number): (string | null)[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() - weekStartsOn + 7) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}

/** "Mon" for a day in a week from the API, in the app's language. */
export const dayLabel = (d: { isoDate?: string; label: string }) => (d.isoDate ? formatWeekdayShort(d.isoDate) : d.label);

export function weekdayLabels(weekStartsOn: number): string[] {
  return Array.from({ length: 7 }, (_, i) => weekdayShort((weekStartsOn + i) % 7));
}

// Dates follow the account's region (lib/format.ts).
export { formatDay, formatLongDate, formatMonth, formatMonthShort, formatRange, formatShortDate } from "./format";
