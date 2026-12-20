import { formatClock } from "./format";
import type { TimedGroup } from "./types";

/** "7:30 AM" or "19:30" -> minutes since midnight */
export function parseDisplayTime(t: string): number {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return 0;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
  return h * 60 + Number(m[2]);
}

/** "13:05" (from <input type="time">) -> "1:05 PM", or "13:05" on a 24-hour clock (Settings → Language and region) */
export function formatTimeInput(value: string): string {
  return formatClock(value);
}

export function groupForTime(value: string): TimedGroup {
  const hh = Number(value.split(":")[0]);
  return hh < 12 ? "Morning" : hh < 17 ? "Afternoon" : "Evening";
}

/** "1:05 PM" -> "13:05" (for <input type="time">) */
export function toInputTime(display: string): string {
  const mins = parseDisplayTime(display);
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}
