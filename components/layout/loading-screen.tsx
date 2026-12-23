/**
 * The full-screen wait while Loop checks who you are: the app's ring mark turning once a beat.
 * It fades in after a moment, so a quick load goes straight to the app without a flash.
 */
import { tr } from "@/lib/i18n";

export function LoadingScreen({ label = tr("Getting your day ready…") }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center px-5">
      <div className="appear-late flex flex-col items-center gap-4">
        <svg viewBox="0 0 64 64" className="h-16 w-16 drop-shadow-sm" aria-hidden>
          <rect width="64" height="64" rx="16" fill="#2F6B4F" />
          <g className="loop-turn">
            <path d="M47 32A15 15 0 1 1 32 17" fill="none" stroke="#F6F4EE" strokeWidth="7" strokeLinecap="round" />
            <circle cx="42.6" cy="21.4" r="4" fill="#9FD3B4" />
          </g>
        </svg>
        <div className="text-center">
          <p className="font-display text-[22px] font-semibold">Loop</p>
          <p className="mt-1 text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
