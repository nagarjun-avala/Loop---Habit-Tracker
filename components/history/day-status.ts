import type { DayStatus } from "@/lib/api-types";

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

export const STATUS_LABEL: Record<DayStatus, string> = {
  done: "done",
  missed: "missed",
  pending: "not done yet",
  skipped: "skipped",
  rest: "not scheduled",
  none: "before this habit",
  future: "still to come",
};

/** The kinds shown in the legend, in reading order. */
export const LEGEND: DayStatus[] = ["done", "missed", "skipped", "rest"];
