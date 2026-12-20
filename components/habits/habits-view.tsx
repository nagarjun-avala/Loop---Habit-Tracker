"use client";

import { ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { useHabits } from "@/lib/habits-context";
import { groupOrder } from "@/lib/constants";
import { AddHabitDialog } from "./add-habit-dialog";
import { DeletedHabits } from "./deleted-habits";
import { cn } from "@/lib/utils";
import { HABIT_COLUMNS } from "./habit-columns";
import { HabitManageRow } from "./habit-manage-row";
import { SortableHabitList } from "./sortable-habit-list";

export function HabitsView() {
  const { habits } = useHabits();
  const breaking = habits.filter((h) => h.kind === "break");
  const addButton = <Button><Plus className="h-4 w-4" aria-hidden /> Add habit</Button>;

  return (
    <>
      <PageHeader
        eyebrow={`${habits.length} ${habits.length === 1 ? "habit" : "habits"}`}
        title="Your habits"
        actions={
          <>
            <ThemeToggle />
            <AddHabitDialog trigger={addButton} />
          </>
        }
      />

      {habits.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No habits yet"
          description="Start with one small thing you can do every day."
          action={<AddHabitDialog trigger={addButton} />}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {groupOrder.map((g) => {
            const items = habits.filter((h) => h.group === g && h.kind !== "break");
            if (g === "Anytime" && items.length === 0) return null; // no empty "Anytime" card; the Add dialog is where you find it
            return (
              <Card key={g} className="px-4 py-4 min-[360px]:px-5 md:px-6">
                <div className={cn("pb-1 pt-1", HABIT_COLUMNS)}>
                  <h2 className="text-[15px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{g}</h2>
                  {/* column headings: only as wide as the columns they sit over */}
                  <span aria-hidden className="hidden text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:block">How often</span>
                  <span aria-hidden className="hidden text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:block">Last 7 days</span>
                  <span aria-hidden className="hidden text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:block">Streak</span>
                  <span aria-hidden className="hidden sm:block" />
                </div>
                {items.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">Nothing scheduled.</p>
                ) : (
                  <SortableHabitList group={g} habits={items} />
                )}
              </Card>
            );
          })}
          {breaking.length > 0 && (
            <Card className="px-4 py-4 min-[360px]:px-5 md:px-6">
              <div className={cn("pb-1 pt-1", HABIT_COLUMNS)}>
                <h2 className="text-[15px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Breaking</h2>
                <span aria-hidden className="hidden text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:block">Kind</span>
                <span aria-hidden className="hidden text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:block">Last 7 days</span>
                <span aria-hidden className="hidden text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:block">Clean run</span>
                <span aria-hidden className="hidden sm:block" />
              </div>
              <ul aria-label="Habits to break">
                {breaking.map((h) => <HabitManageRow key={h.id} habit={h} />)}
              </ul>
            </Card>
          )}
        </div>
      )}

      <DeletedHabits />
    </>
  );
}
