"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useHabits } from "@/lib/habits-context";
import { streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { tr } from "@/lib/i18n";

export function DeleteHabitDialog({ habit, friend, trigger }: { habit: Habit; /** Who it is shared with, if anyone. */ friend?: string; trigger: React.ReactNode }) {
  const { deleteHabit } = useHabits();

  return (
    <ConfirmDialog
      trigger={trigger}
      title={tr("Delete this habit?")}
      description={[
        habit.streak > 0 ? tr("“{name}” and its {streak} will be removed.", { name: habit.name, streak: streakLabel(habit) }) : tr("“{name}” will be removed.", { name: habit.name }),
        tr("This can’t be undone."),
        friend && tr("It also stops sharing it with {friend}, who keeps their own.", { friend }),
      ].filter(Boolean).join(" ")}
      confirmLabel={tr("Delete habit")}
      destructive
      onConfirm={() => deleteHabit(habit.id)}
    />
  );
}
