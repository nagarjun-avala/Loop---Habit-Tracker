import { formatClock, formatRegion } from "./format";
import { msg, tr } from "@/lib/i18n";
// Water tracking: API shapes and display helpers. The target is worked out only on the server (loop-server src/lib/water.ts).

export type Sex = "Male" | "Female" | "Unspecified";
export type Climate = "Temperate" | "Warm" | "Hot";
export type VolumeUnit = "ml" | "l";
export type Intensity = "Low" | "Moderate" | "Vigorous" | "Endurance";

export interface WaterSettings {
  enabled: boolean;
  heightCm: number | null;
  weightKg: number | null;
  birthYear: number | null;
  sex: Sex | null;
  climate: Climate;
  customTargetMl: number | null;
  unit: VolumeUnit;
  advanced: boolean;
  temperatureC: number | null;
  humidityPct: number | null;
  altitudeMeters: number | null;
  foodFraction: number | null;
  wakeHours: number | null;
  glassSizeMl: number | null;
  sweatRateLPerHr: number | null;
  maxFluidLimitMl: number | null;
}

export interface Suggestion {
  bmi: number | null;
  band: "under" | "healthy" | "over" | "obese" | null;
  age: number;
  weightUsedKg: number;
  mlPerKg: number;
  floorMl: number;
  baseMl: number;
}

export interface TargetBreakdown {
  mode: "custom" | "basic" | "advanced";
  baseMl: number;
  exerciseMl: number;
  climateMl: number;
  altitudeMl: number;
  feverMl: number;
  lifestyleMl: number;
  extraLossMl: number;
  foodMl: number;
  targetMl: number;
  glasses: number;
  mlPerWakingHour: number;
  clampedByLimit: boolean;
  warnings: ("adjusted_weight" | "clinical_limit" | "very_high")[];
}

export interface WaterEntry {
  id: string;
  amountMl: number;
  loggedAt: string;
}

export interface WaterDay {
  date: string;
  isToday: boolean;
  entries: WaterEntry[];
  totalMl: number;
  exerciseMinutes: number;
  exerciseIntensity: Intensity | null;
  caffeinatedDrinks: number | null;
  alcoholicDrinks: number | null;
  bodyTempC: number | null;
  extraLossMl: number | null;
  targetMl: number | null;
  breakdown: TargetBreakdown | null;
}

export interface WaterOverview {
  /** Whether the fuller calculator's options are open to this account. */
  pro: boolean;
  settings: WaterSettings | null;
  suggestion: Suggestion | null;
  missing: ("weight" | "birthYear" | "sex")[];
  today: WaterDay | null;
}

export interface WaterStats {
  rangeDays: number;
  days: { date: string; totalMl: number; targetMl: number | null; tracked: boolean }[];
  averageMl: number | null;
  previousAverageMl: number | null;
  goalMet: number;
  countedDays: number;
  bestDay: { date: string; totalMl: number } | null;
  byTwoHours: number[];
  byWeekday: (number | null)[];
  drinksPerDay: number | null;
  usualDrinkMl: number | null;
  firstDrink: string | null;
  lastDrink: string | null;
  streak: number;
  monthTotalMl: number;
  unit: VolumeUnit;
}

/** 2450 -> "2.45 L" (unit l) or "2,450 ml" (unit ml). Small amounts stay in ml either way. */
export function formatVolume(ml: number, unit: VolumeUnit): string {
  if (unit === "l" || ml >= 10_000) return litres(ml);
  return tr("{ml} ml", { ml: ml.toLocaleString(formatRegion()) });
}

/** Always litres, for targets and totals: 2450 -> "2.45 L", 2500 -> "2.5 L", 3000 -> "3 L". */
export function litres(ml: number): string {
  return tr("{litres} L", { litres: Number((ml / 1000).toFixed(2)) });
}

export const BMI_BAND_LABEL: Record<NonNullable<Suggestion["band"]>, string> = {
  under: msg("underweight"),
  healthy: msg("healthy"),
  over: msg("overweight"),
  obese: msg("obese"),
};

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: "Female", label: msg("Female") },
  { value: "Male", label: msg("Male") },
  { value: "Unspecified", label: msg("Prefer not to say") },
];

export const CLIMATE_OPTIONS: { value: Climate; label: string }[] = [
  { value: "Temperate", label: msg("Mild") },
  { value: "Warm", label: msg("Warm") },
  { value: "Hot", label: msg("Hot") },
];

export const INTENSITY_OPTIONS: { value: Intensity; label: string }[] = [
  { value: "Low", label: msg("Light##exercise") },
  { value: "Moderate", label: msg("Moderate##exercise") },
  { value: "Vigorous", label: msg("Hard##exercise") },
  { value: "Endurance", label: msg("Endurance") },
];

/** The lines that explain how a day's target is made up, e.g. ["2.45 L from your body", "+350 ml for 30 min exercise"]. */
export function targetParts(b: TargetBreakdown, exerciseMinutes: number): string[] {
  const out = [b.mode === "custom" ? tr("{amount} your own target", { amount: litres(b.baseMl) }) : tr("{amount} from your body", { amount: litres(b.baseMl) })];
  const add = (ml: number, what: string) => ml > 0 && out.push(`+${tr("{ml} ml", { ml: ml.toLocaleString(formatRegion()) })} ${what}`);
  add(b.exerciseMl, tr("for {minutes} min exercise", { minutes: exerciseMinutes }));
  add(b.climateMl, tr("for the heat"));
  add(b.altitudeMl, tr("for altitude"));
  add(b.feverMl, tr("for a fever"));
  add(b.lifestyleMl, tr("for caffeine and alcohol"));
  add(b.extraLossMl, tr("for extra loss"));
  if (b.foodMl > 0) out.push(tr("−{ml} ml you get from food", { ml: b.foodMl.toLocaleString(formatRegion()) }));
  if (b.clampedByLimit) out.push(tr("held at your doctor’s limit"));
  return out;
}

/** "14:05" -> "2:05 PM", or "14:05" on a 24-hour clock */
export const to12h = (hhmm: string): string => formatClock(hhmm);
