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

/** Icons a goal can wear, by the key the API stores. Keep in step with GOAL_ICONS in the API (src/lib/savings.ts). */
export const GOAL_ICONS = {
  plane: { Icon: Plane, label: "Trip" },
  laptop: { Icon: Laptop, label: "Laptop" },
  smartphone: { Icon: Smartphone, label: "Phone" },
  headphones: { Icon: Headphones, label: "Headphones" },
  camera: { Icon: Camera, label: "Camera" },
  "gamepad-2": { Icon: Gamepad2, label: "Games" },
  shield: { Icon: Shield, label: "Emergency fund" },
  home: { Icon: House, label: "Home" },
  sofa: { Icon: Sofa, label: "Furniture" },
  car: { Icon: Car, label: "Car" },
  bike: { Icon: Bike, label: "Bike" },
  "graduation-cap": { Icon: GraduationCap, label: "Studies" },
  "book-open": { Icon: BookOpen, label: "Books" },
  gem: { Icon: Gem, label: "Jewellery" },
  baby: { Icon: Baby, label: "Baby" },
  "paw-print": { Icon: PawPrint, label: "Pet" },
  "heart-pulse": { Icon: HeartPulse, label: "Health" },
  gift: { Icon: Gift, label: "Gift" },
  "party-popper": { Icon: PartyPopper, label: "Celebration" },
  music: { Icon: Music, label: "Music" },
  dumbbell: { Icon: Dumbbell, label: "Fitness" },
  wrench: { Icon: Wrench, label: "Repairs" },
  landmark: { Icon: Landmark, label: "Deposit" },
  "piggy-bank": { Icon: PiggyBank, label: "Savings" },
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
  month: { income: number; left: number; setAside: number; released: number; free: number; tracked: boolean };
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

export const PACE_LABEL: Record<Pace, string | null> = { reached: "Reached", onTrack: "On track", behind: "Behind", late: "Date passed", noDate: null, unknown: null };

/** "two weeks early", "3 months late", or "" on (or within a few days of) the day. */
export function gapText(finish: string, date: string): string {
  const days = daysBetween(finish, date);
  const n = Math.abs(days);
  if (n < 7) return "";
  const count = n < 60 ? Math.round(n / 7) : Math.round(n / 30.44);
  const unit = n < 60 ? "week" : "month";
  return `${count} ${unit}${count === 1 ? "" : "s"} ${days > 0 ? "early" : "late"}`;
}

/** One line on where a goal is heading: when it's done, and what would make the date when it won't. */
export function paceText(goal: Pick<Goal, "date" | "status" | "schedule">, currency: string): string {
  const { status: s, date } = goal;
  const money = (n: number) => formatMoney(n, currency);
  if (s.pace === "reached") return s.extra ? `${money(s.extra)} more than you needed` : "You have what you need";
  if (s.pace === "late") return `${money(s.toGo)} still to go`;
  const need = s.needPerMonth === null ? "" : s.needPerMonth >= s.toGo ? `${money(s.toGo)} more would make it` : `${money(s.needPerMonth)} a month would make it`;
  if (s.pace === "unknown") return need;
  if (s.pace === "behind") return s.finishOn ? `At this pace: ${formatDay(s.finishOn)}. ${need}` : need;
  if (!s.finishOn) return `${money(s.toGo)} to go`;
  const gap = date ? gapText(s.finishOn, date) : "";
  return `Done by ${formatDay(s.finishOn)}${gap ? `, ${gap}` : ""}`;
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
  if (rule.every !== 1) return "each time";
  if (rule.unit === "month") return rule.monthly?.kind === "days" && rule.monthly.days.length > 1 ? "each time" : "a month";
  if (rule.unit === "week") return (rule.weekdays?.length ?? 1) > 1 ? "each time" : "a week";
  return rule.unit === "day" ? "a day" : "a year";
}

/** What a line in a goal's history is called. */
export function moveLabel(m: SavingsMove): string {
  if (m.kind === "Finish") return "Goal finished";
  if (m.note) return m.note;
  if (m.kind === "Opening") return "Already saved";
  if (m.kind === "Auto") return "Set aside automatically";
  return m.amount < 0 ? "Taken out" : "Added";
}
