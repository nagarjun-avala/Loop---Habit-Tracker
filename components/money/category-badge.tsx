import { HABIT_COLORS, type HabitColor } from "@/lib/habit-look";
import { MONEY_ICONS, type MoneyIcon } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A category's icon on its colour, like a habit's badge. */
export function CategoryBadge({ icon, color, size = "md", className }: { icon: string; color: string; size?: "sm" | "md"; className?: string }) {
  const Icon = MONEY_ICONS[icon as MoneyIcon] ?? MONEY_ICONS.wallet;
  const tone = HABIT_COLORS[color as HabitColor]?.badge ?? HABIT_COLORS.slate.badge;
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", size === "sm" ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-xl", tone, className)}>
      <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
    </span>
  );
}
