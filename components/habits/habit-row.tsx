import { NotebookPen, SkipForward, Undo2 } from "lucide-react";
import { goalText, describeSchedule, isRestDay, streakLabel } from "@/lib/schedule";
import type { ShareDto } from "@/lib/api-types";
import type { Habit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FriendChip } from "@/components/shared/friend-chip";
import { AmountStepper } from "./amount-stepper";
import { HabitBadge } from "./habit-badge";
import { HabitCheck } from "./habit-check";
import { TimerControl } from "./timer-control";
import { NoteDialog } from "./note-dialog";
import { StreakDots } from "./streak-dots";
import { tr } from "@/lib/i18n";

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

const thisWeek = (done: number | undefined, total: number) => tr("{done} of {total} this week", { done: done ?? 0, total });

/** Second line under the name: time, plus how often it's expected (when that isn't simply every day). */
function detail(h: Habit) {
  // on a break nothing is expected, so say how often it is due instead of "2 of 0 this week"
  const weekly = h.schedule.type === "weekly" && (h.onBreak ? describeSchedule(h.schedule) : thisWeek(h.weekDone, h.weekTarget ?? h.schedule.times));
  if (h.goal) {
    const goal = tr("Goal {goal}", { goal: goalText(h.goal) });
    if (weekly) return `${goal} · ${weekly}`;
    return h.schedule.type === "days" || h.schedule.type === "custom" ? `${goal} · ${describeSchedule(h.schedule)}` : goal;
  }
  if (weekly) return weekly;
  if (h.schedule.type === "days" || h.schedule.type === "custom") return describeSchedule(h.schedule);
  return null;
}

const ICON_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** On its own line, in line with the name. */
const UNDER_NAME = "order-1 basis-full pl-14 max-[359px]:pl-5 md:pl-28 lg:max-xl:pl-[60px]";

export function HabitRow({ habit, onToggle, onAmount, onSkip, onNote, share, past = false }: HabitRowProps) {
  // A rest day is shown in the quieter text colour. (Fading the whole row with opacity made the text fail contrast.)
  const rest = isRestDay(habit) || habit.skipped;
  const counts = !!habit.goal && !!onAmount && !habit.skipped;
  // a break pauses it: there is no skip to add or take back
  const canSkip = !habit.onBreak && (habit.skipped || !habit.done);
  const running = !past && !!habit.timer?.running;
  return (
    <li className={cn("flex items-center gap-x-3 border-b border-muted py-2.5 last:border-0 md:gap-x-4", running && "-mx-3 rounded-2xl border-transparent bg-accent px-3 md:-mx-4 md:px-4", (share || counts) && "flex-wrap gap-y-1")}>
      <HabitCheck
        checked={habit.done}
        label={habit.done ? tr("Mark {name} incomplete", { name: habit.name }) : tr("Mark {name} done", { name: habit.name })}
        onToggle={() => onToggle(habit.id)}
      />
      <HabitBadge name={habit.name} icon={habit.icon} color={habit.color} className={cn("max-[359px]:hidden lg:max-xl:hidden", rest && "opacity-60")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-base font-medium", (habit.done || rest) && "text-muted-foreground", habit.done && "line-through")}>{habit.name}</p>
        <p className="text-sm text-muted-foreground">
          {habit.skipped && !habit.onBreak ? tr("Skipped") : [habit.time, detail(habit)].filter(Boolean).join(" · ") || tr("Any time")}
          {/* phones, and tablets (where the sidebar takes the room): the streak goes here, on the second line, instead of taking width from the name */}
          <span className={cn("whitespace-nowrap font-semibold sm:max-md:hidden xl:hidden", rest ? "text-muted-foreground" : "text-success")}> · {streakLabel(habit)}</span>
        </p>
        {habit.note && <p className="mt-0.5 line-clamp-2 whitespace-pre-line break-words text-sm italic text-foreground/80">{habit.note}</p>}
      </div>
      {/* on its own line under the name: next to it, a big amount leaves the name no width and pushes the row out of the card */}
      {counts &&
        (habit.goal!.timed && !past ? (
          <TimerControl habit={habit} onAmount={(a) => onAmount!(habit.id, a)} className={UNDER_NAME} />
        ) : (
          <AmountStepper name={habit.name} goal={habit.goal!} amount={habit.amount} onChange={(a) => onAmount!(habit.id, a)} className={UNDER_NAME} />
        ))}
      <StreakDots history={habit.history} className="hidden sm:max-md:flex xl:flex" />
      <p className={cn("hidden w-[100px] shrink-0 text-right text-sm font-semibold sm:max-md:block xl:block", rest ? "text-muted-foreground" : "text-success")}>{streakLabel(habit)}</p>
      {/* phones: skip and note stack in one column, so the name keeps its width */}
      <div className="flex shrink-0 flex-col sm:flex-row">
        {onSkip && canSkip && (
          <button
            type="button"
            onClick={() => onSkip(habit.id)}
            aria-label={habit.skipped ? tr("Undo skip for {name}", { name: habit.name }) : tr("Skip {name} for this day", { name: habit.name })}
            title={habit.skipped ? tr("Undo skip") : tr("Skip this day (keeps your streak)")}
            className={ICON_BUTTON}
          >
            {habit.skipped ? <Undo2 className="h-4 w-4" aria-hidden /> : <SkipForward className="h-4 w-4" aria-hidden />}
          </button>
        )}
        {onSkip && onNote && !canSkip && <span aria-hidden className="hidden h-9 w-9 shrink-0 sm:block" />}
        {onSkip && !onNote && !canSkip && <span aria-hidden className="h-9 w-9 shrink-0" />}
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
      </div>
      {/* on its own line under the row, in line with the name: the name column is too narrow for it on most screens */}
      {share && (
        <div className="-mt-0.5 flex min-w-0 basis-full order-1 pl-14 md:pl-28 lg:max-xl:pl-[60px]">
          <FriendChip share={share} past={past} />
        </div>
      )}
    </li>
  );
}
