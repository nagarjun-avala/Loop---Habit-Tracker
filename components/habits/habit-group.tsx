import type { ShareDto } from "@/lib/api-types";
import type { Habit } from "@/lib/types";
import { HabitRow } from "./habit-row";

interface HabitGroupProps {
  title: string;
  habits: Habit[];
  onToggle: (id: string) => void;
  onAmount?: (id: string, amount: number) => void;
  onSkip?: (id: string) => void;
  onNote?: (id: string, text: string) => Promise<void>;
  /** Shared habits by habit id, as they stood on the day shown. */
  shared?: Map<string, ShareDto>;
  /** The day shown is not today. */
  past?: boolean;
}

export function HabitGroup({ title, habits, onToggle, onAmount, onSkip, onNote, shared, past }: HabitGroupProps) {
  if (habits.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className="mb-1.5 mt-[18px] text-[15px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{title}</h3>
      <ul>
        {habits.map((h) => (
          <HabitRow key={h.id} habit={h} onToggle={onToggle} onAmount={onAmount} onSkip={onSkip} onNote={onNote} share={shared?.get(h.id)} past={past} />
        ))}
      </ul>
    </section>
  );
}
