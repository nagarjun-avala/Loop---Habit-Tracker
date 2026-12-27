import { NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { streakLabel } from "@/lib/schedule";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HabitBadge } from "./habit-badge";
import { NoteDialog } from "./note-dialog";
import { SlipDialog } from "./slip-dialog";
import { StreakDots } from "./streak-dots";
import { tr } from "@/lib/i18n";

interface BreakRowProps {
  habit: Habit;
  /** Log a slip on the day shown (with an optional note), or take it back. */
  onSlip: (id: string, slipped: boolean, note?: string) => Promise<void>;
  onNote?: (id: string, text: string) => Promise<void>;
  /** The day shown is today. */
  today: boolean;
}

const ICON_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** A habit to break on Today: clean unless you say you slipped. */
export function BreakRow({ habit, onSlip, onNote, today }: BreakRowProps) {
  const status = habit.slipped ? (today ? tr("Slipped today") : tr("Slipped")) : today ? tr("Clean today") : tr("Clean");
  return (
    <li className="flex items-center gap-3 border-b border-muted py-2.5 last:border-0 md:gap-4">
      <HabitBadge
        name={habit.name}
        icon={habit.icon}
        color={habit.slipped ? "red" : habit.color ?? "green"}
        breaking
        className="max-[359px]:hidden lg:max-xl:hidden"
      />
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium">{habit.name}</p>
        <p className="text-sm">
          <span className={cn("inline-block font-semibold", habit.slipped ? "text-red-700 dark:text-[#F08A70]" : "text-success")}>{status}</span>
          {/* phones, and tablets (where the sidebar takes the room): the run goes here instead of its own column */}
          <span className="inline-block text-muted-foreground sm:max-md:hidden xl:hidden">&nbsp;· {streakLabel(habit)}</span>
        </p>
        {habit.note && <p className="mt-0.5 line-clamp-2 whitespace-pre-line break-words text-sm italic text-foreground/80">{habit.note}</p>}
      </div>
      <StreakDots history={habit.history} slips className="hidden sm:max-md:flex xl:flex" />
      <p className={cn("hidden w-[110px] shrink-0 text-right text-sm font-semibold sm:max-md:block xl:block", habit.streak > 0 ? "text-success" : "text-muted-foreground")}>{streakLabel(habit)}</p>
      {habit.slipped ? (
        <Button variant="outline" className="min-h-9 shrink-0 px-3 text-sm" onClick={() => void onSlip(habit.id, false).catch(() => {})} aria-label={tr("Undo slip on {name}", { name: habit.name })}>
          {tr("Undo")}
        </Button>
      ) : (
        <SlipDialog
          habit={habit}
          past={!today}
          onSlip={(note) => onSlip(habit.id, true, note)}
          trigger={
            <Button variant="outline" className="min-h-9 shrink-0 px-3 text-sm text-red-700 dark:text-[#F08A70]" aria-label={tr("I slipped on {name}", { name: habit.name })}>
              {tr("I slipped")}
            </Button>
          }
        />
      )}
      {onNote && (
        <NoteDialog
          habitName={habit.name}
          note={habit.note}
          onSave={(text) => onNote(habit.id, text)}
          trigger={
            <button
              type="button"
              aria-label={habit.note ? tr("Edit note for {name}", { name: habit.name }) : tr("Add a note to {name}", { name: habit.name })}
              title={habit.note ? tr("Edit note") : tr("Add a note")}
              className={cn(ICON_BUTTON, habit.note && "text-primary")}
            >
              <NotebookPen className="h-4 w-4" aria-hidden />
            </button>
          }
        />
      )}
    </li>
  );
}
