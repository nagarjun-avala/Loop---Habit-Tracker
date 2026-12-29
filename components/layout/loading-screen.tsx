/**
 * The full-screen wait while Loop checks who you are: the app's mark writing itself, once a beat.
 * It fades in after a moment, so a quick load goes straight to the app without a flash.
 */
import { LogoMark } from "@/components/layout/logo";
import { tr } from "@/lib/i18n";

export function LoadingScreen({ label = tr("Getting your day ready…") }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center px-5">
      <div className="appear-late flex flex-col items-center gap-4">
        <LogoMark className="h-16 w-16 drop-shadow-sm" writing />
        <div className="text-center">
          <p className="font-display text-[22px] font-semibold">Loop</p>
          <p className="mt-1 text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
