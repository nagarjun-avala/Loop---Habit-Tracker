"use client";

// Savings goals: shapes from the API, icons, and the wording of pace. The rules are the API's (src/lib/savings.ts there).
import {
  Baby, Bike, BookOpen, Camera, Car, Dumbbell, Gamepad2, Gem, Gift, GraduationCap, Headphones, HeartPulse, House, Landmark, Laptop, Music, PartyPopper,
  PawPrint, PiggyBank, Plane, Shield, Smartphone, Sofa, Wrench, type LucideIcon,
} from "lucide-react";
import { formatDay } from "./format";
import type { HabitColor } from "./habit-look";
import { formatMoney } from "./money";
import { daysBetween, nextOn, type RepeatRule } from "./repeat";
import { countOf, msg, tr } from "@/lib/i18n";

/** Icons a goal can wear, by the key the API stores. Keep in step with GOAL_ICONS in the API (src/lib/savings.ts). */
export const GOAL_ICONS = {
  plane: { Icon: Plane, label: msg("Trip") },
  laptop: { Icon: Laptop, label: msg("Laptop") },
  smartphone: { Icon: Smartphone, label: msg("Phone") },
  headphones: { Icon: Headphones, label: msg("Headphones") },
  camera: { Icon: Camera, label: msg("Camera") },
  "gamepad-2": { Icon: Gamepad2, label: msg("Games") },
  shield: { Icon: Shield, label: msg("Emergency fund") },
  home: { Icon: House, label: msg("Home") },
  sofa: { Icon: Sofa, label: msg("Furniture") },
  car: { Icon: Car, label: msg("Car") },
  bike: { Icon: Bike, label: msg("Bike") },
  "graduation-cap": { Icon: GraduationCap, label: msg("Studies") },
  "book-open": { Icon: BookOpen, label: msg("Books") },
  gem: { Icon: Gem, label: msg("Jewellery") },
  baby: { Icon: Baby, label: msg("Baby") },
  "paw-print": { Icon: PawPrint, label: msg("Pet") },
  "heart-pulse": { Icon: HeartPulse, label: msg("Health") },
  gift: { Icon: Gift, label: msg("Gift") },
  "party-popper": { Icon: PartyPopper, label: msg("Celebration") },
  music: { Icon: Music, label: msg("Music") },
  dumbbell: { Icon: Dumbbell, label: msg("Fitness") },
  wrench: { Icon: Wrench, label: msg("Repairs") },
  landmark: { Icon: Landmark, label: msg("Deposit") },
  "piggy-bank": { Icon: PiggyBank, label: msg("Savings") },
} satisfies Record<string, { Icon: LucideIcon; label: string }>;
export type GoalIcon = keyof typeof GOAL_ICONS;
export const GOAL_ICON_KEYS = Object.keys(GOAL_ICONS) as GoalIcon[];

export type Pace = "reached" | "onTrack" | "behind" | "late" | "noDate" | "unknown";

export interface GoalStatus {
  saved: number;
  percent: number;
  toGo: number;
  extra: number;
  pace: Pace;
  finishOn: string | null;
  perMonth: number | null;
  needEach: number | null;
  needPerMonth: number | null;
}

export interface GoalSchedule {
  amount: number;
  rule: RepeatRule;
  /** Null: stopped, the target is reached. */
  next: string | null;
  label: string;
}

export interface Goal {
  id: string;
  name: string;
  icon: GoalIcon;
  color: HabitColor;
  /** Minor units (paise, cents). */
  target: number;
  date: string | null;
  schedule: GoalSchedule | null;
  startedOn: string;
  reachedOn: string | null;
  finished: { on: string; amount: number; cost: number | null } | null;
  createdAt: string;
  status: GoalStatus;
}

export interface GoalsView {
  today: string;
  currency: string;
  saved: number;
  target: number;
  month: { income: number; left: number; carried?: number; setAside: number; released: number; free: number; tracked: boolean };
  goals: Goal[];
  finished: Goal[];
  next: { goalId: string; name: string; date: string; amount: number; label: string }[];
  limits: { maxOpen: number; max: number };
}

export interface SavingsMove {
  id: string;
  /** Above 0 went in, below 0 came out. */
  amount: number;
  kind: "Opening" | "Manual" | "Auto" | "Finish";
  date: string;
  note: string | null;
  createdAt: string;
}

export interface GoalView {
  today: string;
  currency: string;
  goal: Goal;
  /** Newest first. */
  moves: SavingsMove[];
  /** What was saved after each day with a move, oldest first. */
  days: { date: string; saved: number }[];
}

export const PACE_LABEL: Record<Pace, string | null> = { reached: msg("Reached"), onTrack: msg("On track"), behind: msg("Behind"), late: msg("Date passed"), noDate: null, unknown: null };

/** "two weeks early", "3 months late", or "" on (or within a few days of) the day. */
export function gapText(finish: string, date: string): string {
  const days = daysBetween(finish, date);
  const n = Math.abs(days);
  if (n < 7) return "";
  const count = n < 60 ? countOf(Math.round(n / 7), "week") : countOf(Math.round(n / 30.44), "month");
  return days > 0 ? tr("{count} early", { count }) : tr("{count} late", { count });
}

/** One line on where a goal is heading: when it's done, and what would make the date when it won't. */
export function paceText(goal: Pick<Goal, "date" | "status" | "schedule">, currency: string): string {
  const { status: s, date } = goal;
  const money = (n: number) => formatMoney(n, currency);
  if (s.pace === "reached") return s.extra ? tr("{amount} more than you needed", { amount: money(s.extra) }) : tr("You have what you need");
  if (s.pace === "late") return tr("{amount} still to go", { amount: money(s.toGo) });
  const need = s.needPerMonth === null ? "" : s.needPerMonth >= s.toGo ? tr("{amount} more would make it", { amount: money(s.toGo) }) : tr("{amount} a month would make it", { amount: money(s.needPerMonth) });
  if (s.pace === "unknown") return need;
  if (s.pace === "behind") return s.finishOn ? `${tr("At this pace: {date}.", { date: formatDay(s.finishOn) })} ${need}` : need;
  if (!s.finishOn) return tr("{amount} to go", { amount: money(s.toGo) });
  const gap = date ? gapText(s.finishOn, date) : "";
  return `${tr("Done by {date}", { date: formatDay(s.finishOn) })}${gap ? `, ${gap}` : ""}`;
}

const MAX_STEPS = 1000;

/**
 * What the goal form says as you type: when `amount` on each day of `rule` reaches the target, and what each payment would have to
 * be to make `date`. Null fields: too far away to say, or no payment before the date.
 */
export function planPreview(toGo: number, amount: number, rule: RepeatRule, today: string, date: string | null, weekStartsOn: number) {
  const n = Math.ceil(toGo / amount);
  let finishOn: string | null = null;
  let before = 0;
  let d = nextOn(rule, today, weekStartsOn);
  for (let i = 1; d && i <= MAX_STEPS; i++) {
    if (date && d <= date) before++;
    if (i === n) finishOn = d;
    if (i >= n && (!date || d > date)) break;
    d = nextOn(rule, new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10), weekStartsOn);
  }
  return { finishOn, needEach: before && before < MAX_STEPS ? Math.ceil(toGo / before / 100) * 100 : null };
}

/** "a month" / "a week" for a rule that lands once in each, else "each time". */
export function everyText(rule: RepeatRule): string {
  if (rule.every !== 1) return tr("each time");
  if (rule.unit === "month") return rule.monthly?.kind === "days" && rule.monthly.days.length > 1 ? tr("each time") : tr("a month");
  if (rule.unit === "week") return (rule.weekdays?.length ?? 1) > 1 ? tr("each time") : tr("a week");
  return rule.unit === "day" ? tr("a day") : tr("a year");
}

/** What a line in a goal's history is called. */
export function moveLabel(m: SavingsMove): string {
  if (m.kind === "Finish") return tr("Goal finished");
  if (m.note) return m.note;
  if (m.kind === "Opening") return tr("Already saved");
  if (m.kind === "Auto") return tr("Set aside automatically");
  return m.amount < 0 ? tr("Taken out") : tr("Added");
}
