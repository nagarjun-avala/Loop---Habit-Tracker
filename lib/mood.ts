import type { HabitRef } from "@/lib/api-types";
import { formatNumber } from "@/lib/format";
import { msg, msgs, tr } from "@/lib/i18n";

/** The five levels, 1 to 5. Keep in step with MOOD_LEVELS in the API (src/lib/mood.ts). */
export const MOOD_LEVELS = msgs("Awful", "Low", "Okay", "Good", "Great");
/** What a mood can be about, by the key the API stores. Keep in step with MOOD_TAGS in the API. */
export const MOOD_TAGS = {
  work: msg("Work"),
  study: msg("Study"),
  family: msg("Family"),
  friends: msg("Friends"),
  partner: msg("Partner"),
  health: msg("Health"),
  exercise: msg("Exercise"),
  sleep: msg("Sleep"),
  money: msg("Money"),
  food: msg("Food"),
  weather: msg("Weather"),
  alone: msg("Time alone"),
} as const;
export type MoodTag = keyof typeof MOOD_TAGS;
export const MOOD_TAG_KEYS = Object.keys(MOOD_TAGS) as MoodTag[];
/** A tag this version doesn't know (a newer API, say) is left out. */
export const tagLabel = (tag: string): string | null => (tag in MOOD_TAGS ? tr(MOOD_TAGS[tag as MoodTag]) : null);

export const MAX_MOOD_TAGS = 5;
export const MAX_MOOD_NOTE = 200;
/** How far back a mood can be logged or changed. */
export const MOOD_PAST_DAYS = 30;
/** Days with a mood needed on each side before the API compares them. */
export const MIN_SIDE_DAYS = 7;
/** India's free mental health helpline, open day and night. */
export const TELE_MANAS = "14416";

export interface MoodEntry {
  id: string;
  /** 1 (Awful) to 5 (Great) */
  level: number;
  tags: string[];
  note: string | null;
  /** "HH:mm" it was logged, or null when it was added on a later day. */
  time: string | null;
}

/** GET /mood: one day. */
export interface MoodDay {
  date: string;
  isToday: boolean;
  /** Newest first. */
  entries: MoodEntry[];
  /** The day's average, or null with nothing logged. */
  mood: number | null;
  maxEntries: number;
  /** A low week: the card adds a line about talking to someone. */
  lowStretch: boolean;
}

interface MoodCompare {
  withAverage: number | null;
  withDays: number;
  withoutAverage: number | null;
  withoutDays: number;
  /** "waiting": too few days yet. "clear": more than ordinary ups and downs. "unclear": enough days, no clear difference. */
  result: "waiting" | "clear" | "unclear";
}
export type HabitMood = Pick<HabitRef, "id" | "name" | "icon" | "color"> & { kind: "build" | "break" } & MoodCompare;

/** GET /mood/stats */
export interface MoodStats {
  pro: boolean;
  rangeDays: number;
  days: { date: string; mood: number | null }[];
  average: number | null;
  previousAverage: number | null;
  loggedDays: number;
  /** Days in the range since the first mood ever logged. */
  possibleDays: number;
  /** 0 = Sunday. Null until there are four weeks. */
  byWeekday: (number | null)[] | null;
  tags: { tag: string; average: number; times: number }[];
  /** Clear links first, biggest difference first; then unclear; then waiting. */
  habits: HabitMood[];
  sleep: (MoodCompare & { goalMinutes: number }) | null;
}

/** The name nearest to a level or an average: 3.6 is "Good". */
export const moodName = (mood: number) => tr(MOOD_LEVELS[Math.min(5, Math.max(1, Math.round(mood))) - 1]!);

/** 3.6666 → "3.7" */
export const moodNumber = (n: number) => formatNumber(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
