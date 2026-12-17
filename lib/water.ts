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
  return `${ml.toLocaleString("en")} ml`;
}

/** Always litres, for targets and totals: 2450 -> "2.45 L", 2500 -> "2.5 L", 3000 -> "3 L". */
export function litres(ml: number): string {
  return `${Number((ml / 1000).toFixed(2))} L`;
}

export const BMI_BAND_LABEL: Record<NonNullable<Suggestion["band"]>, string> = {
  under: "underweight",
  healthy: "healthy",
  over: "overweight",
  obese: "obese",
};

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: "Female", label: "Female" },
  { value: "Male", label: "Male" },
  { value: "Unspecified", label: "Prefer not to say" },
];

export const CLIMATE_OPTIONS: { value: Climate; label: string }[] = [
  { value: "Temperate", label: "Mild" },
  { value: "Warm", label: "Warm" },
  { value: "Hot", label: "Hot" },
];

export const INTENSITY_OPTIONS: { value: Intensity; label: string }[] = [
  { value: "Low", label: "Light" },
  { value: "Moderate", label: "Moderate" },
  { value: "Vigorous", label: "Hard" },
  { value: "Endurance", label: "Endurance" },
];

/** The lines that explain how a day's target is made up, e.g. ["2.45 L from your body", "+350 ml for 30 min exercise"]. */
export function targetParts(b: TargetBreakdown, exerciseMinutes: number): string[] {
  const out = [b.mode === "custom" ? `${litres(b.baseMl)} your own target` : `${litres(b.baseMl)} from your body`];
  const add = (ml: number, what: string) => ml > 0 && out.push(`+${ml.toLocaleString("en")} ml ${what}`);
  add(b.exerciseMl, `for ${exerciseMinutes} min exercise`);
  add(b.climateMl, "for the heat");
  add(b.altitudeMl, "for altitude");
  add(b.feverMl, "for a fever");
  add(b.lifestyleMl, "for caffeine and alcohol");
  add(b.extraLossMl, "for extra loss");
  if (b.foodMl > 0) out.push(`−${b.foodMl.toLocaleString("en")} ml you get from food`);
  if (b.clampedByLimit) out.push("held at your doctor’s limit");
  return out;
}

/** "14:05" -> "2:05 PM" */
export function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
