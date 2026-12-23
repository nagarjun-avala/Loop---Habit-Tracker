import type { DayStatus } from "@/lib/api-types";
import { msg } from "@/lib/i18n";

/** How each kind of day looks on the history calendars. */
export const STATUS_CLASS: Record<DayStatus, string> = {
  done: "bg-success text-primary-foreground dark:text-background font-semibold",
  missed: "bg-red-500/15 text-red-700 dark:bg-red-400/20 dark:text-red-300",
  pending: "border border-foreground",
  skipped: "border border-dashed border-check text-muted-foreground",
  rest: "bg-muted text-muted-foreground",
  none: "text-muted-foreground",
  future: "text-muted-foreground",
};

/** In English; show them with tr(). */
export const STATUS_LABEL: Record<DayStatus, string> = {
  done: msg("Done"),
  missed: msg("Missed"),
  pending: msg("Not done yet"),
  skipped: msg("Skipped"),
  rest: msg("Not scheduled"),
  none: msg("Before this habit"),
  future: msg("Still to come"),
};

/** Habits to break: a done day is a clean day and a missed one is a slip. */
export const BREAK_STATUS_LABEL: Record<DayStatus, string> = { ...STATUS_LABEL, done: msg("Clean"), missed: msg("Slipped"), pending: msg("Clean so far") };

/** The kinds shown in the legend, in reading order. */
export const LEGEND: DayStatus[] = ["done", "missed", "skipped", "rest"];
export const BREAK_LEGEND: DayStatus[] = ["done", "missed"];
