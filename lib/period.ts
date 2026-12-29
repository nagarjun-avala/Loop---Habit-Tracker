import { msg } from "@/lib/i18n";

/** How heavy, by the key the API stores. Keep in step with FLOWS and SYMPTOMS in the API (src/lib/period.ts). */
export const FLOWS = { spots: msg("Spots"), light: msg("Light##flow"), medium: msg("Medium"), heavy: msg("Heavy") } as const;
export type Flow = keyof typeof FLOWS;
export const FLOW_KEYS = Object.keys(FLOWS) as Flow[];
export const SYMPTOMS = {
  cramps: msg("Cramps"),
  headache: msg("Headache"),
  tired: msg("Tired"),
  bloated: msg("Bloated"),
  breasts: msg("Sore breasts"),
  back: msg("Back pain"),
  acne: msg("Acne"),
  mood: msg("Low mood"),
  cravings: msg("Cravings"),
  sleep: msg("Poor sleep"),
} as const;
export type Symptom = keyof typeof SYMPTOMS;
export const SYMPTOM_KEYS = Object.keys(SYMPTOMS) as Symptom[];

export const MAX_PERIOD_NOTE = 200;
/** Usual lengths a person can give, in days: [shortest, longest]. */
export const CYCLE_LENGTHS = [15, 60] as const;
export const PERIOD_LENGTHS = [1, 14] as const;

export interface PeriodDayNote {
  date: string;
  flow: Flow | null;
  symptoms: Symptom[];
  note: string | null;
}

export interface LoggedPeriod {
  start: string;
  /** Null: still going on. */
  end: string | null;
  /** The last day that counts so far. */
  lastDay: string;
}

export interface Usual {
  days: number;
  /** "logged": worked out. "given": what the person said. "default": neither yet. */
  from: "logged" | "given" | "default";
  shortest: number | null;
  longest: number | null;
  count: number;
}

export interface PeriodSettings {
  cycleLength: number | null;
  periodLength: number | null;
  predict: boolean;
  remind: boolean;
}

export interface Cycle {
  start: string;
  /** Days in the cycle, or the day it is on now. */
  days: number;
  periodDays: number;
  current: boolean;
  /** False for one so long that a period was probably missed: it isn't in the figures. */
  counted: boolean;
}

/** GET /period, and what every change answers with. */
export interface PeriodOverview {
  enabled: boolean;
  today: string;
  /** The first day that can be added or fixed. */
  earliest: string;
  settings: PeriodSettings;
  /** Oldest first. */
  periods: LoggedPeriod[];
  days: PeriodDayNote[];
  /** The first day of a period that has gone on too long to keep counting: ask when it ended. */
  askEnd: string | null;
  usualCycle: Usual;
  usualPeriod: Usual;
  /** Null with nothing logged, or when dates are turned off. */
  next: { date: string; from: string; to: string } | null;
  /** Why it may help to see a doctor, or null. */
  doctor: "long" | "cycles" | "none" | null;
  /** Newest first; the one going on now comes first. */
  cycles: Cycle[];
  noted: { cycles: number; symptoms: { symptom: Symptom; cycles: number; fromDay: number | null; toDay: number | null }[] };
  flowByDay: { day: number; flow: Flow }[];
}

/** Before the person agrees to period tracking there is nothing else. */
export interface PeriodNotSetUp {
  enabled: false;
  today: string;
  earliest: string;
  settings: null;
}
export type PeriodAnswer = PeriodOverview | PeriodNotSetUp;

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
export const periodOn = (periods: readonly LoggedPeriod[], date: string) => periods.find((p) => p.start <= date && date <= p.lastDay) ?? null;
/** What was noted on a day; an empty note when nothing was. */
export const noteOn = (days: readonly PeriodDayNote[], date: string): PeriodDayNote => days.find((d) => d.date === date) ?? { date, flow: null, symptoms: [], note: null };

export const DOCTOR_LINES = {
  long: msg("This period has gone on for more than 7 days. It may help to mention this to a doctor."),
  cycles: msg("Your last cycles were shorter than 21 days or longer than 35. It may help to mention this to a doctor."),
  none: msg("It’s been about 3 months since your last period started. It may help to mention this to a doctor."),
} as const;

export const PRIVATE_LINE = msg("Only shown to you. Never in emails, shared habits or the weekly review.");
