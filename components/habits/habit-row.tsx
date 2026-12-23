import { NotebookPen, SkipForward, Undo2 } from "lucide-react";
import { describeSchedule, isRestDay, streakLabel } from "@/lib/schedule";
import type { ShareDto } from "@/lib/api-types";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FriendChip } from "@/components/shared/friend-chip";
import { AmountStepper } from "./amount-stepper";
import { HabitBadge } from "./habit-badge";
import { HabitCheck } from "./habit-check";
import { NoteDialog } from "./note-dialog";
import { StreakDots } from "./streak-dots";

interface HabitRowProps {
  habit: Habit;
  onToggle: (id: string) => void;
  /** Count habits: set how far the day got. */
  onAmount?: (id: string, amount: number) => void;
  /** Skip the day shown, or take the skip back. */
  onSkip?: (id: string) => void;
  /** Save the note on the day shown (empty text removes it). */
  onNote?: (id: string, text: string) => Promise<void>;
  /** Shared with a friend: how they did on the day shown. */
  share?: ShareDto;
  past?: boolean;
}

/** Second line under the name: time, plus how often it's expected (when that isn't simply every day). */
function detail(h: Habit) {
  if (h.goal) {
    const goal = `Goal ${h.goal.target}${h.goal.unit ? ` ${h.goal.unit}` : ""}`;
    if (h.schedule.type === "weekly") return `${goal} · ${h.weekDone ?? 0} of ${h.weekTarget ?? h.schedule.times} this week`;
    return h.schedule.type === "days" || h.schedule.type === "custom" ? `${goal} · ${describeSchedule(h.schedule)}` : goal;
  }
  if (h.schedule.type === "weekly") return `${h.weekDone ?? 0} of ${h.weekTarget ?? h.schedule.times} this week`;
  if (h.schedule.type === "days" || h.schedule.type === "custom") return describeSchedule(h.schedule);
  return null;
}

const ICON_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function HabitRow({ habit, onToggle, onAmount, onSkip, onNote, share, past = false }: HabitRowProps) {
  // A rest day is shown in the quieter text colour. (Fading the whole row with opacity made the text fail contrast.)
  const rest = isRestDay(habit) || habit.skipped;
  return (
    <li className={cn("flex items-center gap-x-3 border-b border-muted py-2.5 last:border-0 md:gap-x-4", share && "flex-wrap gap-y-1")}>
      <HabitCheck
        checked={habit.done}
        label={`Mark ${habit.name} ${habit.done ? "incomplete" : "done"}`}
        onToggle={() => onToggle(habit.id)}
      />
      <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} className={cn("max-[359px]:hidden lg:max-xl:hidden", rest && "opacity-60")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-base font-medium", (habit.done || rest) && "text-muted-foreground", habit.done && "line-through")}>{habit.name}</p>
        <p className="text-sm text-muted-foreground">
          {habit.skipped ? "Skipped" : [habit.time, detail(habit)].filter(Boolean).join(" · ") || "Any time"}
          {/* phones: the streak goes here, on the second line, instead of taking width from the name */}
          <span className={cn("whitespace-nowrap font-semibold sm:hidden", rest ? "text-muted-foreground" : "text-success")}> · {streakLabel(habit)}</span>
        </p>
        {habit.note && <p className="mt-0.5 line-clamp-2 whitespace-pre-line break-words text-sm italic text-foreground/80">{habit.note}</p>}
      </div>
      {habit.goal && onAmount && !habit.skipped && <AmountStepper name={habit.name} goal={habit.goal} amount={habit.amount} onChange={(a) => onAmount(habit.id, a)} />}
      <StreakDots history={habit.history} className={cn("hidden sm:flex", habit.goal && "lg:flex sm:hidden")} />
      <p className={cn("hidden w-[100px] shrink-0 text-right text-sm font-semibold sm:block", rest ? "text-muted-foreground" : "text-success")}>{streakLabel(habit)}</p>
      {/* phones: skip and note stack in one column, so the name keeps its width */}
      <div className="flex shrink-0 flex-col sm:flex-row">
        {onSkip && (habit.skipped || !habit.done) && (
          <button
            type="button"
            onClick={() => onSkip(habit.id)}
            aria-label={habit.skipped ? `Undo skip for ${habit.name}` : `Skip ${habit.name} for this day`}
            title={habit.skipped ? "Undo skip" : "Skip this day (keeps your streak)"}
            className={ICON_BUTTON}
          >
            {habit.skipped ? <Undo2 className="h-4 w-4" aria-hidden /> : <SkipForward className="h-4 w-4" aria-hidden />}
          </button>
        )}
        {onSkip && onNote && !habit.skipped && habit.done && <span aria-hidden className="hidden h-9 w-9 shrink-0 sm:block" />}
        {onSkip && !onNote && !habit.skipped && habit.done && <span aria-hidden className="h-9 w-9 shrink-0" />}
        {onNote && (
          <NoteDialog
            habitName={habit.name}
            note={habit.note}
            onSave={(text) => onNote(habit.id, text)}
            trigger={
              <button
                type="button"
                aria-label={habit.note ? `Edit note for ${habit.name}` : `Add a note to ${habit.name}`}
                title={habit.note ? "Edit note" : "Add a note"}
                className={cn(ICON_BUTTON, habit.note && "text-primary")}
              >
                <NotebookPen className="h-4 w-4" aria-hidden />
              </button>
            }
          />
        )}
      </div>
      {/* on its own line under the row, in line with the name: the name column is too narrow for it on most screens */}
      {share && (
        <div className="-mt-0.5 flex min-w-0 basis-full pl-14 md:pl-28 lg:max-xl:pl-[60px]">
          <FriendChip share={share} past={past} />
        </div>
      )}
    </li>
  );
}
