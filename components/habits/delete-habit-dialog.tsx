"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useHabits } from "@/lib/habits-context";
import { streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";

export function DeleteHabitDialog({ habit, friend, trigger }: { habit: Habit; /** Who it is shared with, if anyone. */ friend?: string; trigger: React.ReactNode }) {
  const { deleteHabit } = useHabits();

  return (
    <ConfirmDialog
      trigger={trigger}
      title="Delete this habit?"
      description={`“${habit.name}”${habit.streak > 0 ? ` and its ${streakLabel(habit)}` : ""} will be removed. This can’t be undone.${friend ? ` It also stops sharing it with ${friend}, who keeps their own.` : ""}`}
      confirmLabel="Delete habit"
      destructive
      onConfirm={() => deleteHabit(habit.id)}
    />
  );
}
