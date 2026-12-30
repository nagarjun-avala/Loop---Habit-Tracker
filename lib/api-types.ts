import type { TimerDto } from "@/lib/habit-timer";
import type { DaySummary, Goal, Schedule, TimeOfDay } from "./types";
import type { HabitColor, HabitIcon } from "./habit-look";

export interface HabitDto {
  id: string;
  name: string;
  group: TimeOfDay;
  /** 24-hour "HH:mm", or null for an Anytime habit */
  time: string | null;
  done: boolean;
  streak: number;
  /** the 7 days before today, oldest first */
  history: boolean[];
  streakUnit: "day" | "week";
  schedule: Schedule;
  due: boolean;
  weekDone?: number;
  weekTarget?: number;
  rate7: number | null;
  /** Missing from an API older than count goals. */
  goal?: Goal | null;
  amount?: number;
  /** Timed habits: how far the day's timer is at the moment of the answer. Missing from an API older than timers. */
  timer?: TimerDto | null;
  skipped?: boolean;
  /** A break pauses this habit on the day asked about (done anyway or not). Missing from an API older than choosing habits for a break. */
  onBreak?: boolean;
  /** Missing from an API older than notes. */
  note?: string | null;
  /** Place in the user's own order, or null if never put in order. Missing from an API older than reordering. */
  position?: number | null;
  /** Icon and colour keys (see lib/habit-look.ts). Missing from an API older than icons. */
  icon?: string | null;
  color?: string | null;
  /** Its own reminder times, 24-hour "HH:mm" sorted. Missing from an API older than habit reminders. */
  reminders?: string[];
  /** Missing from an API older than habits to break (all habits were "build" then). */
  kind?: "build" | "break";
  cleanSince?: string | null;
  slipped?: boolean;
}

/** A break, "from" to "to" inclusive. */
export interface PauseDto {
  id: string;
  from: string;
  to: string;
  /** The habits that go on as usual; every other habit is paused. */
  keepGoing?: string[];
}

/** A browser signed in to the account. */
export interface SessionDto {
  id: string;
  userAgent: string | null;
  createdAt: string;
  /** Updated at most once an hour. */
  lastUsedAt: string;
  /** The browser asking. */
  current: boolean;
}

/** A deleted habit that can be brought back. */
export interface ArchivedHabitDto {
  id: string;
  name: string;
  group: TimeOfDay;
  time: string | null;
  schedule: Schedule;
  icon?: string | null;
  color?: string | null;
  /** When it was deleted (ISO instant). */
  archivedAt: string;
  kind?: "build" | "break";
}

export interface MeDto {
  id: string;
  email: string;
  emailVerified: boolean;
  /** An email change waiting for the link in the new inbox to be clicked. */
  pendingEmail?: string | null;
  name: string | null;
  timezone: string;
  locale: string;
  /** The app's language: "en", "hi" or "te". Null or missing (an older account or API) means English. */
  language?: string | null;
  weekStartsOn: number;
  reminderEnabled: boolean;
  /** 24-hour "HH:mm" */
  reminderTime: string;
  /** "12h", "24h", or null for the region's own clock. */
  timeFormat?: "12h" | "24h" | null;
  /** Signing in with a password also needs an authenticator app code. */
  twoStepEnabled?: boolean;
  /** Mood shows on Today and Analytics. Missing (an older API) means on. */
  moodEnabled?: boolean;
  /** Missing from an older API: off. */
  periodEnabled?: boolean;
  /** "Your week" shows on Today at the start of a new week. Missing means on. */
  reviewOnToday?: boolean;
  /** The weekly review email. */
  reviewEmail?: boolean;
}

export interface TwoStepStatus {
  enabled: boolean;
  enabledAt: string | null;
  backupCodesLeft: number;
}

export interface WeekResponse {
  days: DaySummary[];
}

export interface HeatmapResponse {
  days: { date: string; level: number }[];
}

export interface Overview {
  /** Average over this week so far; null when there is nothing to average yet. */
  completionRate: number | null;
  /** Same days last week. */
  lastWeekRate: number | null;
  /** Points up (+) / down (-) on last week; null when either week has no data. */
  delta: number | null;
  checkIns: number;
  perfectDays: number;
  bestStreak: { habitId: string; name: string; streak: number; unit: "day" | "week" } | null;
}

export interface MonthCompletions {
  habitId: string;
  month: string;
  /** days in that month with a check-in */
  dates: string[];
  /** days in that month with a note, oldest first (missing from an API older than notes) */
  notes?: { date: string; text: string }[];
  /** habits to break: days in that month with a slip (dates then holds the clean days) */
  slips?: string[];
  /** first day a check-in makes sense (the day the habit was created) */
  startDate: string;
  today: string;
}

/** What happened to a habit on one day (see GET /habits/:id/history). */
export type DayStatus = "done" | "missed" | "pending" | "skipped" | "rest" | "none" | "future";

export interface Tally {
  done: number;
  /** done + missed: days that counted */
  expected: number;
  /** null when nothing counted */
  rate: number | null;
}

export interface StreakRun {
  length: number;
  unit: "day" | "week";
  /** first and last check-in of the run */
  from: string;
  to: string;
}

export interface HabitHistory {
  habit: HabitDto;
  year: number;
  firstYear: number;
  today: string;
  startDate: string;
  /** every day of the year, 1 January first; `amount` only for count habits */
  days: { date: string; status: DayStatus; /** beside "skipped": a break did it */ onBreak?: true; amount?: number }[];
  months: (Tally & { month: string; amount?: number })[];
  yearTotal: Tally & { amount?: number };
  allTime: Tally & { checkIns: number; bestStreak: StreakRun | null; currentStreak: number; streakUnit: "day" | "week" };
}

export interface HabitRef {
  id: string;
  name: string;
  icon: HabitIcon | null;
  color: HabitColor | null;
}

/** GET /analytics/habits?range=: figures use finished days (today is left out until it ends); the trend shows today too. */
export interface HabitStats {
  /** Whether the account has the fuller figures (a year, the water link). */
  pro: boolean;
  rangeDays: number;
  completion: number | null;
  previousCompletion: number | null;
  delta: number | null;
  /** One point a day up to 30 days, one a week beyond (`date` is the week's first day). */
  trend: { unit: "day" | "week"; points: { date: string; percent: number | null }[] };
  improving: (HabitRef & { from: number; to: number })[];
  slipping: (HabitRef & { from: number; to: number })[];
  /** 0 = Sunday */
  byWeekday: (number | null)[];
  bestWeekday: { day: number; percent: number } | null;
  worstWeekday: { day: number; percent: number } | null;
  byTimeOfDay: Record<"Morning" | "Afternoon" | "Evening" | "Anytime", number | null>;
  countHabits: (HabitRef & { goalTarget: number; goalUnit: string | null; averageAmount: number | null; goalHit: number; countedDays: number })[];
  skips: number;
  pausedDays: number;
  mostSkipped: (HabitRef & { days: number })[];
  water: { metPercent: number; missedPercent: number; metDays: number; missedDays: number } | null;
  habits: { id: string; rate: number | null; countedDays: number }[];
}

/** POST /me/import/preview: what an imported file holds, before anything is saved. */
export interface ImportPreview {
  source: "loop-json" | "loop-csv" | "loop-habit-tracker" | "csv";
  habits: { key: number; name: string; kind: "build" | "break"; checkIns: number; skips: number; slips: number; notes: number; from: string | null; to: string | null; match: { id: string; name: string } | null }[];
  existing: { id: string; name: string; kind: "build" | "break" }[];
  extras: { pauses: number; tasks: number; waterEntries: number; sleepEntries: number; moodEntries?: number; periodDays?: number; moneyEntries?: number; goals?: number };
  dropped: { future: number; tooOld: number; unreadable: number };
}

/** POST /me/import: what was added. */
export interface ImportSummary {
  habitsAdded: number;
  habitsMerged: number;
  checkIns: number;
  amounts: number;
  skips: number;
  slips: number;
  notes: number;
  pauses: number;
  tasks: number;
  waterEntries: number;
  sleepEntries: number;
  moodEntries?: number;
  /** Periods and days with something noted. */
  periodDays?: number;
  moneyEntries?: number;
  goals?: number;
  alreadyThere: number;
  dropped: { future: number; tooOld: number; unreadable: number };
}

/** A friend's day on a shared habit. "off" covers skips, breaks and unscheduled days alike; "none" is before sharing began. */
export type SharedDayStatus = "done" | "missed" | "open" | "off" | "none";

export interface SharedFriendDto {
  name: string;
  /** On the day asked about. */
  status: SharedDayStatus;
  /** "N a week" habits only. */
  week?: { done: number; target: number };
}

export interface SharedStreakDto {
  unit: "day" | "week";
  current: number;
  best: number;
  /** Days (or weeks) you both did it, out of the ones that counted. */
  together: number;
  counted: number;
}

/** One of your habits that you share with a friend. */
export interface ShareDto {
  id: string;
  habitId: string;
  habitName: string;
  /** The first shared day, "YYYY-MM-DD". */
  since: string;
  friend: SharedFriendDto;
  streak: SharedStreakDto;
}

export interface ShareDetailDto extends ShareDto {
  /** The last 15 days since sharing began, oldest first. */
  days: { date: string; me: SharedDayStatus; friend: SharedDayStatus }[];
}

/** An invite link nobody has used yet. The link itself is only given when it is made. */
export interface ShareInviteDto {
  id: string;
  habitId: string;
  habitName: string;
  expiresAt: string;
}

/** What an invite link is for, shown before signing in. */
export interface InvitePreviewDto {
  from: string;
  habit: { name: string; icon: string | null; color: string | null; schedule: Schedule; goal: Goal | null };
  expiresAt: string;
}
