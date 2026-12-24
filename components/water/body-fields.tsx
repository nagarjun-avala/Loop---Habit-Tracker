"use client";

import * as React from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CLIMATE_OPTIONS, SEX_OPTIONS, type Climate, type Sex, type WaterSettings } from "@/lib/water";
import { msg, tr } from "@/lib/i18n";

export interface BodyForm {
  heightCm: string;
  weight: string;
  weightUnit: "kg" | "lb";
  birthYear: string;
  sex: Sex | null;
  climate: Climate;
}

export const bodyFormFrom = (s: WaterSettings | null): BodyForm => ({
  heightCm: s?.heightCm ? String(s.heightCm) : "",
  weight: s?.weightKg ? String(s.weightKg) : "",
  weightUnit: "kg",
  birthYear: s?.birthYear ? String(s.birthYear) : "",
  sex: s?.sex ?? null,
  climate: s?.climate ?? "Temperate",
});

/** Checks the form and turns it into the API's body, or returns what is wrong. */
export function bodyPayload(f: BodyForm, thisYear: number): { body?: Record<string, unknown>; error?: string } {
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const height = num(f.heightCm);
  const weight = num(f.weight);
  const year = num(f.birthYear);
  if (weight === null || Number.isNaN(weight)) return { error: tr("Enter your weight.") };
  if (year === null || !Number.isInteger(year) || year < 1900 || year > thisYear) return { error: tr("Enter your birth year, e.g. 1998.") };
  if (!f.sex) return { error: tr("Choose your sex. Water needs differ by sex.") };
  if (height !== null && (Number.isNaN(height) || height < 100 || height > 250)) return { error: tr("Height should be between 100 and 250 cm.") };
  const kg = f.weightUnit === "lb" ? weight * 0.45359237 : weight;
  if (kg < 25 || kg > 300) return { error: tr("That weight looks wrong. Check it and the kg / lb switch.") };
  return { body: { heightCm: height === null ? null : Math.round(height), weight, weightUnit: f.weightUnit, birthYear: year, sex: f.sex, climate: f.climate } };
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 min-w-0 rounded-lg px-2 py-1 text-sm leading-tight font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === o.value ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tr(o.label)}
        </button>
      ))}
    </div>
  );
}

export { Choice };

/** Height, weight (kg or lb), birth year, sex and climate: what the suggested water target comes from. */
export function BodyFields({ form, onChange, idPrefix }: { form: BodyForm; onChange: (f: BodyForm) => void; idPrefix: string }) {
  const set = (patch: Partial<BodyForm>) => onChange({ ...form, ...patch });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label={tr("Height (cm)")} htmlFor={`${idPrefix}-height`}>
        <Input id={`${idPrefix}-height`} inputMode="numeric" placeholder={tr("e.g. 170")} value={form.heightCm} onChange={(e) => set({ heightCm: e.target.value })} />
      </Field>
      <Field label={tr("Weight")} htmlFor={`${idPrefix}-weight`}>
        <div className="flex gap-2">
          <Input id={`${idPrefix}-weight`} inputMode="decimal" placeholder={form.weightUnit === "kg" ? tr("e.g. 68") : tr("e.g. 150")} value={form.weight} onChange={(e) => set({ weight: e.target.value })} />
          <div className="w-28 shrink-0">
            <Choice label={tr("Weight unit")} value={form.weightUnit} options={[{ value: "kg", label: msg("kg") }, { value: "lb", label: msg("lb") }]} onChange={(weightUnit) => set({ weightUnit })} />
          </div>
        </div>
      </Field>
      <Field label={tr("Birth year")} htmlFor={`${idPrefix}-year`}>
        <Input id={`${idPrefix}-year`} inputMode="numeric" placeholder={tr("e.g. 1998")} value={form.birthYear} onChange={(e) => set({ birthYear: e.target.value })} />
      </Field>
      <Field label={tr("Where you live is usually")} htmlFor={`${idPrefix}-climate`}>
        <Choice label={tr("Climate")} value={form.climate} options={CLIMATE_OPTIONS} onChange={(climate) => set({ climate })} />
      </Field>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-sm font-semibold">{tr("Sex")}</span>
        <Choice label={tr("Sex")} value={form.sex} options={SEX_OPTIONS} onChange={(sex) => set({ sex })} />
      </div>
    </div>
  );
}
