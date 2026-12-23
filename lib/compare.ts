/** "Up 6 points on last week." for the This week cards. */
import { tr, trn } from "@/lib/i18n";

export function describeDelta(delta: number | null | undefined): string {
  if (delta == null) return tr("Not enough data to compare yet.");
  if (delta === 0) return tr("Same as last week.");
  const n = Math.abs(delta);
  return delta > 0 ? trn(n, "Up {n} point on last week.", "Up {n} points on last week.") : trn(n, "Down {n} point on last week.", "Down {n} points on last week.");
}
