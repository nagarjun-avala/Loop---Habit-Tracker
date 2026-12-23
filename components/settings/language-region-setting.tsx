"use client";

import * as React from "react";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useLanguage } from "@/components/language-provider";
import { formatClock, formatLongDate, formatNumber, REGIONS, regionUses24h, type RegionTag } from "@/lib/format";
import { useSettings } from "@/lib/settings-context";
import { languageOf, LANGUAGES, msgs, tr, type Language } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";
import { notify } from "@/lib/notify";

const CLOCKS = msgs("Region default", "12-hour", "24-hour");
type Clock = (typeof CLOCKS)[number];
const selectClass =
  "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Changing the language draws the whole app again, which would leave you at the top of Settings; this brings you back here.
// A time limit rather than a yes or no, so it survives the field being mounted twice and is forgotten if you go elsewhere.
let comeBackUntil = 0;

function useComeBack(ref: React.RefObject<HTMLSelectElement | null>) {
  React.useEffect(() => {
    if (Date.now() > comeBackUntil) return;
    const timer = setInterval(() => {
      const el = ref.current;
      if (el?.offsetParent && !el.disabled) {
        el.scrollIntoView({ block: "center" });
        el.focus({ preventScroll: true });
        comeBackUntil = 0;
      } else if (Date.now() <= comeBackUntil) return;
      clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [ref]);
}

function LanguageField() {
  const { language, change } = useLanguage();
  const { status, flush } = useSettings();
  const [choosing, setChoosing] = React.useState<Language | null>(null);
  const ref = React.useRef<HTMLSelectElement>(null);
  useComeBack(ref);

  const choose = async (next: Language) => {
    setChoosing(next);
    try {
      await flush(); // the page is about to be drawn again: save what was just typed first
      comeBackUntil = Date.now() + 10_000;
      await change(next);
    } catch {
      comeBackUntil = 0;
      setChoosing(null);
      notify(tr("Couldn’t change the language. Check your connection."));
    }
  };

  return (
    <Field label={tr("Language")} htmlFor="language">
      <select ref={ref} id="language" value={choosing ?? language} disabled={status !== "ready" || choosing !== null} onChange={(e) => void choose(languageOf(e.target.value))} className={selectClass}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>{l.own}</option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">{tr("For the app and the emails Loop sends you. What you type stays as you wrote it.")}</p>
    </Field>
  );
}

/** Language, region (how dates, times and numbers look) and clock, with a live preview. */
export function LanguageRegionSetting() {
  const { settings, status, update } = useSettings();
  const clock: Clock = settings.timeFormat === "12h" ? "12-hour" : settings.timeFormat === "24h" ? "24-hour" : "Region default";
  const regionClock = regionUses24h(settings.locale) ? "24-hour" : "12-hour";
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <div className="flex flex-col gap-4">
      <LanguageField />
      <Field label={tr("Region")} htmlFor="region">
        <select
          id="region"
          value={settings.locale}
          disabled={status !== "ready"}
          onChange={(e) => update({ locale: e.target.value as RegionTag })}
          className={selectClass}
        >
          {REGIONS.map((r) => (
            <option key={r.tag} value={r.tag}>{tr(r.name)}</option>
          ))}
        </select>
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{tr("Clock")}</span>
        <SegmentedControl
          label={tr("Clock")}
          value={clock}
          options={CLOCKS}
          onChange={(c) => update({ timeFormat: c === "12-hour" ? "12h" : c === "24-hour" ? "24h" : null })}
        />
        {clock === "Region default" && <p className="text-xs text-muted-foreground">{tr("{clock} in {region}.", { clock: tr(regionClock), region: tr(REGIONS.find((r) => r.tag === settings.locale)?.name ?? "") })}</p>}
      </div>
      <p data-testid="format-preview" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        {trx("Preview: <b>{example}</b>", { b: (s) => <span className="font-semibold text-foreground">{s}</span> }, { example: `${formatLongDate(todayIso())} · ${formatClock(time)} · ${formatNumber(100000)}` })}
      </p>
    </div>
  );
}
