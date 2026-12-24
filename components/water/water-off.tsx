import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SectionNote } from "@/components/ui/section-note";
import { tr } from "@/lib/i18n";

/** The Water tab when tracking is turned off in Settings. */
export function WaterOff() {
  return (
    <SectionNote title={tr("Water")} action={<Button asChild variant="outline"><Link href="/settings">{tr("Open Settings")}</Link></Button>}>
      {tr("Water tracking is off. You can turn it on in Settings.")}
    </SectionNote>
  );
}
