"use client";

import * as React from "react";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatClock, formatLongDate, formatNumber, REGIONS, regionUses24h, type RegionTag } from "@/lib/format";
import { useSettings } from "@/lib/settings-context";

const CLOCKS = ["Region default", "12-hour", "24-hour"] as const;
type Clock = (typeof CLOCKS)[number];
const selectClass =
  "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Region (how dates, times and numbers look), clock, and language (English only for now), with a live preview. */
export function LanguageRegionSetting() {
  const { settings, status, update } = useSettings();
  const clock: Clock = settings.timeFormat === "12h" ? "12-hour" : settings.timeFormat === "24h" ? "24-hour" : "Region default";
  const regionClock = regionUses24h(settings.locale) ? "24-hour" : "12-hour";
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <div className="flex flex-col gap-4">
      <Field label="Region" htmlFor="region">
        <select
          id="region"
          value={settings.locale}
          disabled={status !== "ready"}
          onChange={(e) => update({ locale: e.target.value as RegionTag })}
          className={selectClass}
        >
          {REGIONS.map((r) => (
            <option key={r.tag} value={r.tag}>{r.name}</option>
          ))}
        </select>
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Clock</span>
        <SegmentedControl
          label="Clock"
          value={clock}
          options={CLOCKS}
          onChange={(c) => update({ timeFormat: c === "12-hour" ? "12h" : c === "24-hour" ? "24h" : null })}
        />
        {clock === "Region default" && <p className="text-xs text-muted-foreground">{regionClock} in {REGIONS.find((r) => r.tag === settings.locale)?.name}.</p>}
      </div>
      <Field label="Language" htmlFor="language">
        <select id="language" value="en" disabled={status !== "ready"} onChange={() => undefined} className={selectClass}>
          <option value="en">English</option>
        </select>
        <p className="text-xs text-muted-foreground">More languages are coming later.</p>
      </Field>
      <p data-testid="format-preview" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        Preview: <span className="font-semibold text-foreground">{formatLongDate(todayIso())} · {formatClock(time)} · {formatNumber(100000)}</span>
      </p>
    </div>
  );
}
