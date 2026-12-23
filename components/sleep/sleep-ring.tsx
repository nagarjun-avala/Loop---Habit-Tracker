import { hm } from "@/lib/sleep";
import { tr } from "@/lib/i18n";

interface SleepRingProps {
  totalMinutes: number;
  goalMinutes: number;
  size?: number;
}

/** How much of the sleep goal the day reached, as a ring. Hours and minutes in the middle. */
export function SleepRing({ totalMinutes, goalMinutes, size = 120 }: SleepRingProps) {
  const r = 56;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(1, totalMinutes / goalMinutes);
  const big = hm(totalMinutes);

  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={tr("{length} of {goal} sleep", { length: big, goal: hm(goalMinutes) })} className="shrink-0">
      <circle cx="70" cy="70" r={r} fill="none" strokeWidth="14" className="stroke-track" />
      {ratio > 0 && (
        <circle
          cx="70" cy="70" r={r} fill="none" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`} transform="rotate(-90 70 70)"
          className="stroke-indigo-500 transition-[stroke-dasharray] duration-500 dark:stroke-indigo-400"
        />
      )}
      <text x="70" y="72" textAnchor="middle" fontSize={big.length > 8 ? 18 : big.length > 5 ? 25 : 30} fontWeight="700" className="fill-foreground font-display">{big}</text>
      <text x="70" y="94" textAnchor="middle" fontSize="15" className="fill-muted-foreground">{tr("of {goal}", { goal: hm(goalMinutes) })}</text>
    </svg>
  );
}
