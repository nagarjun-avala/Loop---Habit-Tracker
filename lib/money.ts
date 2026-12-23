// Money tracking: shapes the API sends (loop-server src/services/money.ts), formatting and a small shared store for the
// currency, categories, budgets and repeating entries so every money screen reads the same copy.
"use client";

import * as React from "react";
import {
  Baby, BookOpen, Briefcase, Bus, Car, CircleDot, Clapperboard, Coffee, Dumbbell, Fuel, Gift, GraduationCap, HeartPulse, House, Landmark,
  Laptop, PawPrint, Percent, Plane, Receipt, Repeat, Shirt, ShoppingBag, ShoppingBasket, Smartphone, Sparkles, Store, Undo2, Users, Utensils,
  Wallet, Wrench, type LucideIcon,
} from "lucide-react";
import type { HabitColor } from "./habit-look";
import type { GoalIcon, Pace } from "./savings";
import { api } from "./api";
import { formatRegion } from "./format";
import type { RepeatEnds, RepeatRule } from "./repeat";

export type MoneyKind = "Expense" | "Income";
export const PAID_WITH = ["Cash", "UPI", "Card", "Bank", "Other"] as const;
export type PaidWith = (typeof PAID_WITH)[number];
export const PAID_WITH_LABEL: Record<PaidWith, string> = { Cash: "Cash", UPI: "UPI", Card: "Card", Bank: "Bank transfer", Other: "Other" };
export const OVERALL = "all";
/** Each region's own currency (same as the API). */
export const REGION_CURRENCY: Record<string, string> = {
  "en-IN": "INR", "en-US": "USD", "en-GB": "GBP", "en-CA": "CAD", "en-AU": "AUD", "en-IE": "EUR", "en-NZ": "NZD", "en-SG": "SGD", "en-ZA": "ZAR",
};

/** Icons a category can wear, by the key the API stores. Keep in step with MONEY_ICONS in the API (src/lib/money.ts). */
export const MONEY_ICONS = {
  utensils: Utensils, "shopping-basket": ShoppingBasket, bus: Bus, fuel: Fuel, home: House, receipt: Receipt, "shopping-bag": ShoppingBag,
  "heart-pulse": HeartPulse, "graduation-cap": GraduationCap, clapperboard: Clapperboard, plane: Plane, repeat: Repeat, gift: Gift,
  sparkles: Sparkles, users: Users, landmark: Landmark, "circle-dot": CircleDot, briefcase: Briefcase, store: Store, laptop: Laptop,
  percent: Percent, "undo-2": Undo2, coffee: Coffee, car: Car, smartphone: Smartphone, baby: Baby, "paw-print": PawPrint, dumbbell: Dumbbell,
  "book-open": BookOpen, wrench: Wrench, shirt: Shirt, wallet: Wallet,
} satisfies Record<string, LucideIcon>;
export type MoneyIcon = keyof typeof MONEY_ICONS;
export const MONEY_ICON_KEYS = Object.keys(MONEY_ICONS) as MoneyIcon[];

export interface Subcategory {
  key: string;
  name: string;
  builtin: boolean;
  hidden: boolean;
}
export interface Category {
  key: string;
  kind: MoneyKind;
  name: string;
  icon: string;
  color: string;
  builtin: boolean;
  hidden: boolean;
  subcategories: Subcategory[];
}

export interface MoneyRepeatRule {
  rule: RepeatRule;
  ends: RepeatEnds;
}

export interface MoneyRepeat {
  id: string;
  kind: MoneyKind;
  amount: number;
  category: string;
  subcategory: string | null;
  paidWith: PaidWith | null;
  note: string | null;
  repeat: MoneyRepeatRule | null;
  repeatLabel: string | null;
  endsLabel: string | null;
  nextDate: string | null;
  count: number;
}

export interface MoneyMeta {
  currency: string;
  customCurrency: string | null;
  currencies: string[];
  pro: boolean;
  categories: Category[];
  budgets: { category: string; amount: number }[];
  repeats: MoneyRepeat[];
  limits: { maxEntriesPerDay: number; maxOwnCategories: number; maxOwnSubcategories: number; maxRepeats: number };
}

export interface MoneyEntry {
  id: string;
  kind: MoneyKind;
  /** Minor units (paise, cents). */
  amount: number;
  category: string;
  subcategory: string | null;
  date: string;
  paidWith: PaidWith | null;
  note: string | null;
  repeatId: string | null;
  createdAt: string;
}

export interface CategoryTotal {
  key: string;
  amount: number;
  percent: number;
  subcategories: { key: string | null; amount: number }[];
}

export interface BudgetStatus {
  category: string;
  amount: number;
  spent: number;
  percent: number;
  level: "ok" | "warn" | "over";
}

export interface MonthView {
  /** Savings goals this month: added minus taken out, what finished goals gave back, and what's left after both. */
  goals?: { setAside: number; released: number; free: number };
  today: string;
  currency: string;
  month: string;
  income: number;
  spent: number;
  left: number;
  savingsRate: number | null;
  previous: { income: number; spent: number; spentSoFar: number; savingsRate: number | null; hasData: boolean };
  averagePerDay: number;
  expenseCategories: CategoryTotal[];
  incomeCategories: CategoryTotal[];
  days: { date: string; spent: number; earned: number }[];
  budgets: BudgetStatus[];
  pace: { left: number; daysLeft: number; perDay: number } | null;
  firstMonth: string | null;
  entries: MoneyEntry[];
  comingUp: { repeatId: string; date: string; kind: MoneyKind; amount: number; category: string; subcategory: string | null; note: string | null; repeatLabel: string; endsLabel: string | null }[];
}

export interface TodayMoney {
  today: string;
  currency: string;
  started: boolean;
  spentToday: number;
  earnedToday: number;
  spentMonth: number;
  budget: { amount: number; left: number; percent: number } | null;
  /** One savings goal to show; null without any open. */
  goal: { id: string; name: string; icon: GoalIcon; color: HabitColor; percent: number; toGo: number; pace: Pace; others: number } | null;
}

export interface MoneyStats {
  pro: boolean;
  currency: string;
  started: boolean;
  categories: Category[];
  rangeDays: number;
  from: string;
  to: string;
  income: number;
  spent: number;
  saved: number;
  savingsRate: number | null;
  previous: { income: number; spent: number; savingsRate: number | null } | null;
  entryCount: number;
  averagePerDay: number;
  bucket: "day" | "week" | "month";
  buckets: { from: string; to: string; spent: number; earned: number }[];
  topCategories: (CategoryTotal & { previous: number | null })[];
  movers: { key: string; parent: string | null; amount: number; previous: number }[];
  byWeekday: (number | null)[];
  largest: { date: string; amount: number; category: string; subcategory: string | null; note: string | null }[];
  goals?: { total: number; byGoal: { id: string; name: string; icon: GoalIcon; color: HabitColor; amount: number }[] };
  habits: { goodDays: number; otherDays: number; goodAverage: number; otherAverage: number } | null;
}

// ---------- formatting ----------

/** Minor units as money in the account's currency and number style: 4805000 → "₹48,050", 48050 → "₹480.50". */
export function formatMoney(minor: number, currency: string, opts: { sign?: boolean; whole?: boolean } = {}): string {
  const major = Math.abs(minor) / 100;
  const cents = !opts.whole && minor % 100 !== 0;
  const s = major.toLocaleString(formatRegion(), { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  if (minor < 0) return `−${s}`;
  return opts.sign ? `+${s}` : s;
}

/** The currency's own symbol: "₹", "$", "£". */
export function currencySymbol(currency: string): string {
  return (0).toLocaleString(formatRegion(), { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).replace(/[\d\s.,]/g, "");
}

/** What someone typed ("1,250.5", "480") as minor units, or null when it isn't an amount (more than 2 decimals, zero, too big). */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[,\s]/g, "").replace(/^[^\d.]+/, "");
  if (!/^\d*\.?\d{0,2}$/.test(t) || t === "" || t === ".") return null;
  const minor = Math.round(Number(t) * 100);
  return minor >= 1 && minor <= 1_000_000_000 ? minor : null;
}

/** Minor units back to what goes in the amount box: 48050 → "480.50", 48000 → "480". */
export const amountText = (minor: number) => (minor % 100 ? (minor / 100).toFixed(2) : String(minor / 100));

/** "+12%" / "−9%" change from `before` to `now`; null without a before. */
export function percentChange(now: number, before: number): number | null {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

/** Names and looks for every category and subcategory key. */
export function categoryIndex(categories: Category[]) {
  const map = new Map<string, { name: string; category: Category; sub: Subcategory | null }>();
  for (const c of categories) {
    map.set(c.key, { name: c.name, category: c, sub: null });
    for (const s of c.subcategories) map.set(s.key, { name: s.name, category: c, sub: s });
  }
  return map;
}

/** "Food and dining › Restaurants" */
export function categoryLabel(index: ReturnType<typeof categoryIndex>, category: string, subcategory: string | null) {
  const c = index.get(category)?.name ?? "Other";
  const s = subcategory ? index.get(subcategory)?.name : null;
  return s ? `${c} › ${s}` : c;
}

// ---------- shared store for the meta ----------

let meta: MoneyMeta | null = null;
let loading: Promise<MoneyMeta> | null = null;
let version = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setMoneyMeta(next: MoneyMeta) {
  meta = next;
  emit();
}

/** Reload after something changed elsewhere (a repeat added, a category deleted). Also bumps `version` so month views reload. */
export async function reloadMoneyMeta() {
  loading = api.get<MoneyMeta>("/money/meta");
  try {
    setMoneyMeta(await loading);
  } finally {
    loading = null;
  }
}

/** Tells every money screen its numbers are stale (an entry was added in a dialog). */
export function bumpMoney() {
  version++;
  emit();
}

export function useMoneyMeta() {
  const snapshot = React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => meta,
    () => null
  );
  const v = React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => 0
  );
  const [error, setError] = React.useState(false);
  React.useEffect(() => {
    if (meta || loading) return;
    reloadMoneyMeta().catch(() => setError(true));
  }, []);
  return { meta: snapshot, version: v, error };
}

/** Forget everything on sign-out. */
export function resetMoneyMeta() {
  meta = null;
  emit();
}
