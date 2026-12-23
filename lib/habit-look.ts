import {
  Apple, Bed, Bike, BookOpen, Brain, Briefcase, Code, Coffee, Dog, Droplet, Dumbbell, Footprints, Heart, Leaf, Moon, Music,
  PenLine, PhoneOff, Pill, Salad, Smile, Sparkles, Sun, Wallet, type LucideIcon,
} from "lucide-react";
import { msg } from "@/lib/i18n";

/** The icons a habit can wear, by the key the API stores. Keep in step with HABIT_ICONS in the API (src/schemas.ts). */
export const HABIT_ICONS = {
  droplet: { Icon: Droplet, label: msg("Water") },
  dumbbell: { Icon: Dumbbell, label: msg("Workout") },
  footprints: { Icon: Footprints, label: msg("Walk") },
  bike: { Icon: Bike, label: msg("Cycling") },
  heart: { Icon: Heart, label: msg("Heart") },
  pill: { Icon: Pill, label: msg("Medicine") },
  apple: { Icon: Apple, label: msg("Fruit") },
  salad: { Icon: Salad, label: msg("Healthy food") },
  coffee: { Icon: Coffee, label: msg("Coffee") },
  bed: { Icon: Bed, label: msg("Sleep") },
  sun: { Icon: Sun, label: msg("Sun") },
  moon: { Icon: Moon, label: msg("Moon") },
  "book-open": { Icon: BookOpen, label: msg("Reading") },
  "pen-line": { Icon: PenLine, label: msg("Writing") },
  brain: { Icon: Brain, label: msg("Learning") },
  code: { Icon: Code, label: msg("Code") },
  briefcase: { Icon: Briefcase, label: msg("Work") },
  wallet: { Icon: Wallet, label: msg("Money") },
  music: { Icon: Music, label: msg("Music") },
  smile: { Icon: Smile, label: msg("Mood") },
  leaf: { Icon: Leaf, label: msg("Nature") },
  dog: { Icon: Dog, label: msg("Pet") },
  "phone-off": { Icon: PhoneOff, label: msg("Phone off") },
  sparkles: { Icon: Sparkles, label: msg("Sparkles") },
} satisfies Record<string, { Icon: LucideIcon; label: string }>;
export type HabitIcon = keyof typeof HABIT_ICONS;
export const HABIT_ICON_KEYS = Object.keys(HABIT_ICONS) as HabitIcon[];

/**
 * The colours a habit can wear, by the key the API stores. Keep in step with HABIT_COLORS in the API.
 * `badge` tints the icon square (dark shade on a pale fill; light shade on a faint fill in dark mode), both readable as text.
 * `swatch` is the solid dot in the picker. Class names are written out in full so Tailwind keeps them.
 */
export const HABIT_COLORS = {
  red: { label: msg("Red"), badge: "bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300", swatch: "bg-red-500" },
  orange: { label: msg("Orange"), badge: "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-300", swatch: "bg-orange-500" },
  amber: { label: msg("Amber"), badge: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300", swatch: "bg-amber-400" },
  green: { label: msg("Green"), badge: "bg-green-100 text-green-800 dark:bg-green-400/15 dark:text-green-300", swatch: "bg-green-600" },
  teal: { label: msg("Teal"), badge: "bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300", swatch: "bg-teal-500" },
  blue: { label: msg("Blue"), badge: "bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300", swatch: "bg-blue-500" },
  indigo: { label: msg("Indigo"), badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300", swatch: "bg-indigo-500" },
  violet: { label: msg("Violet"), badge: "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300", swatch: "bg-violet-500" },
  pink: { label: msg("Pink"), badge: "bg-pink-100 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300", swatch: "bg-pink-500" },
  slate: { label: msg("Slate"), badge: "bg-slate-200 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300", swatch: "bg-slate-500" },
} as const;
export type HabitColor = keyof typeof HABIT_COLORS;
export const HABIT_COLOR_KEYS = Object.keys(HABIT_COLORS) as HabitColor[];

/** No colour picked: the app's own quiet greys. */
export const NEUTRAL_BADGE = "bg-muted text-muted-foreground";

/** A value this version doesn't know (a newer API, say) reads as none rather than breaking the page. */
export const iconFrom = (v: unknown): HabitIcon | null => (typeof v === "string" && v in HABIT_ICONS ? (v as HabitIcon) : null);
export const colorFrom = (v: unknown): HabitColor | null => (typeof v === "string" && v in HABIT_COLORS ? (v as HabitColor) : null);
