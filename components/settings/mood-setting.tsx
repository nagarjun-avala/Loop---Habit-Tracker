"use client";

import { Switch } from "@/components/ui/switch";
import { useSettings } from "@/lib/settings-context";
import { tr } from "@/lib/i18n";

/** Shows or hides mood on Today and Analytics. */
export function MoodSetting() {
  const { settings, update } = useSettings();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <span className="text-base font-medium">{tr("Show mood on Today and Analytics")}</span>
        <Switch label={tr("Show mood on Today and Analytics")} checked={settings.moodEnabled} onCheckedChange={(v) => update({ moodEnabled: v })} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{tr("Turning this off hides mood and keeps what you’ve logged.")}</p>
    </>
  );
}
