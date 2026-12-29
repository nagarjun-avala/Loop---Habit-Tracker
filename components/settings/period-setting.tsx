"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { LengthSelect } from "@/components/period/length-select";
import { PeriodSetupDialog } from "@/components/period/period-setup-dialog";
import { api } from "@/lib/api";
import { countOf, tr } from "@/lib/i18n";
import { notify } from "@/lib/notify";
import { CYCLE_LENGTHS, PERIOD_LENGTHS, type PeriodAnswer, type PeriodSettings } from "@/lib/period";
import { useSettings } from "@/lib/settings-context";

function Row({ title, text, checked, onChange }: { title: string; text: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-base font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
      <Switch label={title} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Turns period tracking on and off, and deletes it. */
export function PeriodSetting() {
  const { setPeriodEnabled } = useSettings();
  const [data, setData] = React.useState<PeriodAnswer>();
  const [failed, setFailed] = React.useState(false);
  const [setup, setSetup] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    api.get<PeriodAnswer>("/period").then((d) => !cancelled && setData(d), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const saved = (d: PeriodAnswer) => {
    setData(d);
    setPeriodEnabled(d.enabled);
  };
  const run = (change: () => Promise<PeriodAnswer>) => {
    const before = data;
    void change().then(saved, (err: unknown) => {
      setData(before);
      notify(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
    });
  };
  const patch = (body: Partial<PeriodSettings>) => {
    if (data?.settings) setData({ ...data, settings: { ...data.settings, ...body } });
    run(() => api.patch<PeriodAnswer>("/period/settings", body));
  };

  if (failed) return <p role="alert" className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load this. Check your connection and refresh.")}</p>;

  const on = !!data?.enabled;
  const settings = data?.settings;
  return (
    <div className="flex flex-col gap-5">
      <Row
        title={tr("Track my period")}
        text={on ? tr("Turning this off hides the tab and keeps what you’ve logged.") : tr("Adds a Period tab to Today and Analytics.")}
        checked={on}
        onChange={(want) => data && (want && !data.settings ? setSetup(true) : run(() => api.patch<PeriodAnswer>("/period/settings", { enabled: want })))}
      />

      {data && on && settings && data.settings && (
        <>
          <div className="grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-2">
            {([
              { id: "cycle", label: tr("My cycle is usually"), usual: data.usualCycle, range: CYCLE_LENGTHS, key: "cycleLength" },
              { id: "length", label: tr("My period usually lasts"), usual: data.usualPeriod, range: PERIOD_LENGTHS, key: "periodLength" },
            ] as const).map(({ id, label, usual, range, key }) =>
              usual.from === "logged" ? (
                <div key={id}>
                  <p className="text-sm font-semibold">{label}</p>
                  <p className="mt-1 text-[15px]">{countOf(usual.days, "day")} <span className="text-sm text-muted-foreground">{tr("Worked out from what you logged")}</span></p>
                </div>
              ) : (
                <LengthSelect key={id} id={`period-${id}`} label={label} none={tr("I’m not sure")} range={range} value={settings[key]} onChange={(v) => patch({ [key]: v })} />
              )
            )}
          </div>
          <div className="border-t pt-5">
            <Row title={tr("Show when the next one is likely")} text={tr("Turn this off if dates don’t suit you now, for example during pregnancy, on birth control or in menopause.")} checked={settings.predict} onChange={(predict) => patch({ predict })} />
          </div>
          {settings.predict && (
            <div className="border-t pt-5">
              <Row title={tr("Remind me on my phone 2 days before")} text={tr("Needs the Loop phone app. The notification only says “A reminder from Loop”. Nothing is emailed.")} checked={settings.remind} onChange={(remind) => patch({ remind })} />
            </div>
          )}
        </>
      )}

      {settings && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <p className="text-sm text-muted-foreground">{tr("Removes every period, note and symptom. The rest of your account stays.")}</p>
          <ConfirmDialog
            destructive
            trigger={<Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950">{tr("Delete period data")}</Button>}
            title={tr("Delete your period data?")}
            description={tr("This deletes every period, symptom and note you logged, and turns period tracking off. It can’t be undone.")}
            confirmLabel={tr("Delete")}
            onConfirm={() => run(() => api.del<PeriodAnswer>("/period"))}
          />
        </div>
      )}

      {data && <PeriodSetupDialog open={setup} onOpenChange={setSetup} today={data.today} earliest={data.earliest} onSaved={(o) => (setSetup(false), saved(o))} />}
    </div>
  );
}
