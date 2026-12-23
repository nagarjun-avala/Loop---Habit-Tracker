import { cn } from "@/lib/utils";
import { MOOD_LEVELS } from "@/lib/mood";
import { tr } from "@/lib/i18n";

const MOUTHS = [
  "M8 16.6c1.2-2.6 6.8-2.6 8 0",
  "M8.6 15.9c1.1-1.2 5.7-1.2 6.8 0",
  "M8.5 15.2h7",
  "M8.2 14.4c1.4 1.8 6.2 1.8 7.6 0",
  "M7.6 13.6h8.8c-.4 5-8.4 5-8.8 0z",
];

/** The face for a level from 1 to 5. Decorative: the level's name always sits with it. */
export function MoodFace({ level, className }: { level: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("h-6 w-6 shrink-0", className)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9 9.2v.6M15 9.2v.6" />
      <path d={MOUTHS[level - 1]} fill={level === 5 ? "currentColor" : undefined} />
    </svg>
  );
}

export function MoodIcon() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
      <MoodFace level={4} className="h-[18px] w-[18px]" />
    </span>
  );
}

interface MoodFacesProps {
  /** The question the faces answer, for screen readers. */
  label: string;
  /** The picked level, or null. */
  value: number | null;
  onPick: (level: number) => void;
  disabled?: boolean;
}

/** The five faces to pick from. */
export function MoodFaces({ label, value, onPick, disabled }: MoodFacesProps) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-5 gap-1">
      {MOOD_LEVELS.map((name, i) => {
        const on = value === i + 1;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onPick(i + 1)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-2xl border pb-1.5 pt-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on
                ? "border-rose-600 bg-rose-100 font-semibold text-rose-700 dark:border-rose-400 dark:bg-rose-950 dark:text-rose-300"
                : "border-transparent text-muted-foreground hover:bg-muted"
            )}
          >
            <MoodFace level={i + 1} className="h-[30px] w-[30px]" />
            {tr(name)}
          </button>
        );
      })}
    </div>
  );
}
