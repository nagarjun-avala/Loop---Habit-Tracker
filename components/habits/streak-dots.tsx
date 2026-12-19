import { cn } from "@/lib/utils";

/** The last 7 days as dots. `slips`: a habit to break, where an empty day is a slip, shown in the warning colour. */
export function StreakDots({ history, className, slips }: { history: boolean[]; className?: string; slips?: boolean }) {
  return (
    <div className={cn("flex gap-[5px]", className)} aria-hidden>
      {history.map((on, i) => (
        <span key={i} data-slip={slips && !on ? "" : undefined} className={cn("h-2.5 w-2.5 rounded-full", on ? "bg-primary" : slips ? "bg-red-600 dark:bg-[#F08A70]" : "bg-dot")} />
      ))}
    </div>
  );
}
