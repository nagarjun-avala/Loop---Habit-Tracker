import { addDaysISO, formatShortDate } from "@/lib/calendar";
import { formatTimeInput } from "@/lib/time";
import type { Task } from "@/lib/types";
import { msgs, tr } from "@/lib/i18n";

/** Days late (0 when due today or later, or undated). */
export function daysLate(task: Pick<Task, "date">, today: string): number {
  if (!task.date || task.date >= today) return 0;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${task.date}T00:00:00Z`)) / 86_400_000);
}

/** "Today", "Tomorrow", "Mon 21 Dec" */
export function dayLabel(date: string, today: string): string {
  if (date === today) return tr("Today");
  if (date === addDaysISO(today, 1)) return tr("Tomorrow");
  if (date === addDaysISO(today, -1)) return tr("Yesterday");
  return formatShortDate(date);
}

/** The line under a task's title: its day (left out under the Today heading) and time. */
export function taskWhen(task: Pick<Task, "date" | "time">, today: string, { hideToday = false } = {}): string | null {
  if (!task.date) return null;
  const day = hideToday && task.date === today ? null : dayLabel(task.date, today);
  const time = task.time ? formatTimeInput(task.time) : null;
  return [day, time].filter(Boolean).join(" · ") || null;
}

export type TaskSection = "Overdue" | "Today" | "Next 7 days" | "Later" | "No date";
export const SECTIONS: TaskSection[] = [...msgs("Overdue", "Today", "Next 7 days", "Later", "No date")];

export function sectionOf(task: Pick<Task, "date">, today: string): TaskSection {
  if (!task.date) return "No date";
  if (task.date < today) return "Overdue";
  if (task.date === today) return "Today";
  if (task.date <= addDaysISO(today, 7)) return "Next 7 days";
  return "Later";
}
