"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BodyFields, bodyFormFrom, bodyPayload, Choice, type BodyForm } from "@/components/water/body-fields";
import { PlusNote } from "@/components/analytics/plus-note";
import { PlusTag } from "@/components/ui/plus-tag";
import { api } from "@/lib/api";
import { useHabits } from "@/lib/habits-context";
import { BMI_BAND_LABEL, litres, type VolumeUnit, type WaterOverview, type WaterSettings } from "@/lib/water";
import { msg, tr } from "@/lib/i18n";

type Advanced = Record<"temperatureC" | "humidityPct" | "altitudeMeters" | "foodPct" | "wakeHours" | "glassSizeMl" | "sweatRateLPerHr" | "maxFluidLitres", string>;

const advancedFrom = (s: WaterSettings | null): Advanced => {
  const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return {
    temperatureC: str(s?.temperatureC),
    humidityPct: str(s?.humidityPct),
    altitudeMeters: str(s?.altitudeMeters),
    foodPct: s?.foodFraction != null ? String(Math.round(s.foodFraction * 100)) : "",
    wakeHours: str(s?.wakeHours),
    glassSizeMl: str(s?.glassSizeMl),
    sweatRateLPerHr: str(s?.sweatRateLPerHr),
    maxFluidLitres: s?.maxFluidLimitMl != null ? String(s.maxFluidLimitMl / 1000) : "",
  };
};

/** "Body and water" on the Settings page: the details the water target comes from, your own target, and how amounts are shown. */
export function WaterSetting() {
  const { today } = useHabits();
  const year = Number(today?.slice(0, 4)) || new Date().getFullYear();
  const [overview, setOverview] = React.useState<WaterOverview>();
  const [form, setForm] = React.useState<BodyForm>(bodyFormFrom(null));
  const [own, setOwn] = React.useState<string | null>(null);
  const [unit, setUnit] = React.useState<VolumeUnit>("ml");
  const [advanced, setAdvanced] = React.useState(false);
  const [plusNote, setPlusNote] = React.useState(false);
  const [adv, setAdv] = React.useState<Advanced>(advancedFrom(null));
  const [error, setError] = React.useState<string>();
  const [saved, setSaved] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback((o: WaterOverview) => {
    setOverview(o);
    setForm(bodyFormFrom(o.settings));
    setOwn(o.settings?.customTargetMl != null ? String(o.settings.customTargetMl / 1000) : null);
    setUnit(o.settings?.unit ?? "ml");
    setAdvanced(o.settings?.advanced ?? false);
    setAdv(advancedFrom(o.settings));
  }, []);

  React.useEffect(() => {
    api.get<WaterOverview>("/water").then(load, () => setError(tr("Couldn’t load your water settings.")));
  }, [load]);

  const put = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(undefined);
    setSaved(false);
    try {
      load(await api.put<WaterOverview>("/water/settings", body));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const { body, error: problem } = bodyPayload(form, year);
    if (!body) return setError(problem);
    let customTargetMl: number | null = null;
    if (own !== null) {
      const l = Number(own);
      if (!own || Number.isNaN(l) || l < 0.5 || l > 10) return setError(tr("Enter your own target between 0.5 and 10 litres."));
      customTargetMl = Math.round(l * 1000);
    }
    const extra: Record<string, unknown> = {};
    if (overview?.pro) {
      const n = (v: string) => (v.trim() === "" ? null : Number(v));
      const vals = { temperatureC: n(adv.temperatureC), humidityPct: n(adv.humidityPct), altitudeMeters: n(adv.altitudeMeters), wakeHours: n(adv.wakeHours), glassSizeMl: n(adv.glassSizeMl), sweatRateLPerHr: n(adv.sweatRateLPerHr) };
      if (Object.values(vals).some((v) => v !== null && Number.isNaN(v))) return setError(tr("Check the numbers under Fuller calculator."));
      const food = n(adv.foodPct);
      const limit = n(adv.maxFluidLitres);
      Object.assign(extra, vals, {
        advanced,
        humidityPct: vals.humidityPct === null ? null : Math.round(vals.humidityPct),
        altitudeMeters: vals.altitudeMeters === null ? null : Math.round(vals.altitudeMeters),
        wakeHours: vals.wakeHours === null ? null : Math.round(vals.wakeHours),
        glassSizeMl: vals.glassSizeMl === null ? null : Math.round(vals.glassSizeMl),
        foodFraction: food === null || Number.isNaN(food) ? null : food / 100,
        maxFluidLimitMl: limit === null || Number.isNaN(limit) ? null : Math.round(limit * 1000),
      });
    }
    void put({ ...body, customTargetMl, unit, ...extra });
  };

  if (!overview) return error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p> : <p className="text-sm text-muted-foreground">{tr("Loading…")}</p>;

  const s = overview.settings;
  const sug = overview.suggestion;
  const enabled = s?.enabled ?? false;

  return (
    <form onSubmit={save} noValidate>
      <div className="flex items-center justify-between gap-4">
        <span className="text-base font-medium">{tr("Track water")}</span>
        <Switch label={tr("Track water")} checked={enabled} onCheckedChange={(v) => (s ? void put({ enabled: v }) : setError(tr("Fill in your details below and save to start.")))} />
      </div>

      <div className="mt-4">
        <BodyFields form={form} onChange={setForm} idPrefix="settings-water" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">{tr("Daily target")}</span>
          <Choice label={tr("Daily target")} value={own === null ? "suggested" : "own"} options={[{ value: "suggested", label: msg("Suggested") }, { value: "own", label: msg("My own") }]} onChange={(v) => setOwn(v === "own" ? (own ?? (sug ? String(sug.baseMl / 1000) : "")) : null)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">{tr("Show amounts in")}</span>
          <Choice label={tr("Show amounts in")} value={unit} options={[{ value: "ml", label: msg("ml") }, { value: "l", label: msg("Litres") }]} onChange={setUnit} />
        </div>
      </div>
      {own !== null && (
        <Field label={tr("My own daily target (litres)")} htmlFor="water-own" className="mt-4 max-w-xs">
          <Input id="water-own" inputMode="decimal" value={own} onChange={(e) => setOwn(e.target.value)} />
        </Field>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        {sug
          ? sug.bmi !== null && sug.band
            ? tr("Suggested: {amount} a day from BMI {bmi} ({band}), age {age} and sex ({ml} ml per kg). Exercise and heat add to it on the day.", { amount: litres(sug.baseMl), bmi: sug.bmi, band: tr(BMI_BAND_LABEL[sug.band]), age: sug.age, ml: sug.mlPerKg })
            : tr("Suggested: {amount} a day from age {age} and sex ({ml} ml per kg). Exercise and heat add to it on the day.", { amount: litres(sug.baseMl), age: sug.age, ml: sug.mlPerKg })
          : s
          ? tr("Fill in weight, birth year and sex for a suggested target (not given under 18).")
          : tr("Fill in your details and save to start tracking water.")}
      </p>

      {/* on Free it shows with a Plus tag, and turning it on explains Plus instead */}
      <div className="mt-5 rounded-2xl border p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-base font-medium">{tr("Fuller calculator")}{!overview.pro && <PlusTag />}</p>
            <p className="text-sm text-muted-foreground">{tr("Counts heat and humidity, altitude, how hard you train, coffee and alcohol, and the water you get from food.")}</p>
          </div>
          <Switch label={tr("Fuller calculator")} checked={overview.pro && advanced} onCheckedChange={(v) => (overview.pro ? setAdvanced(v) : setPlusNote(v))} />
        </div>
        {!overview.pro && plusNote && (
          <PlusNote onClose={() => setPlusNote(false)}>{tr("The fuller calculator comes with Loop Plus. It adjusts your target for heat, altitude, training, caffeine and food.")}</PlusNote>
        )}
        {overview.pro && advanced && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([
              ["temperatureC", tr("Usual temp (°C)"), tr("e.g. 30")],
              ["humidityPct", tr("Humidity (%)"), tr("e.g. 60")],
              ["altitudeMeters", tr("Altitude (m)"), tr("e.g. 900")],
              ["foodPct", tr("From food (%)"), "20"],
              ["wakeHours", tr("Hours awake"), "16"],
              ["glassSizeMl", tr("Glass size (ml)"), "250"],
              ["sweatRateLPerHr", tr("Sweat rate (L/h)"), tr("If measured")],
              ["maxFluidLitres", tr("Doctor’s limit (L)"), tr("If you have one")],
            ] as const).map(([key, label, placeholder]) => (
              <Field key={key} label={label} htmlFor={`water-${key}`}>
                <Input id={`water-${key}`} inputMode="decimal" placeholder={placeholder} value={adv[key]} onChange={(e) => setAdv((a) => ({ ...a, [key]: e.target.value }))} />
              </Field>
            ))}
          </div>
        )}
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="mt-5 flex items-center gap-3">
        <Button type="submit" disabled={busy}>{s ? tr("Save") : tr("Start tracking water")}</Button>
        {saved && <span role="status" className="text-sm text-muted-foreground">{tr("Saved.")}</span>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{tr("A general guide, not medical advice. If you have kidney or heart problems, or are pregnant, ask your doctor how much to drink.")}</p>
    </form>
  );
}
