import { tr } from "@/lib/i18n";

interface WaterRingProps {
  totalMl: number;
  targetMl: number | null;
  size?: number;
}

/** How much of the day's water is in, as a ring. Litres in the middle. */
export function WaterRing({ totalMl, targetMl, size = 120 }: WaterRingProps) {
  const r = 56;
  const c = 2 * Math.PI * r;
  const ratio = targetMl ? Math.min(1, totalMl / targetMl) : 0;
  const label = targetMl ? tr("{total} of {target} litres", { total: (totalMl / 1000).toFixed(2), target: (targetMl / 1000).toFixed(2) }) : tr("{total} litres", { total: (totalMl / 1000).toFixed(2) });

  return (
    <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={label} className="shrink-0">
      <circle cx="70" cy="70" r={r} fill="none" strokeWidth="14" className="stroke-track" />
      {ratio > 0 && <circle
        cx="70" cy="70" r={r} fill="none" strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${c * ratio} ${c}`} transform="rotate(-90 70 70)"
        className="stroke-sky-500 transition-[stroke-dasharray] duration-500"
      />}
      <text x="70" y="72" textAnchor="middle" fontSize="32" fontWeight="700" className="fill-foreground font-display">{(totalMl / 1000).toFixed(2)}</text>
      <text x="70" y="94" textAnchor="middle" fontSize="15" className="fill-muted-foreground">{targetMl ? tr("of {target} L", { target: (targetMl / 1000).toFixed(2) }) : tr("litres")}</text>
    </svg>
  );
}
