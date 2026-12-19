import { HABIT_COLORS, HABIT_ICONS, NEUTRAL_BADGE, type HabitColor, type HabitIcon } from "@/lib/habit-look";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface HabitBadgeProps {
  name: string;
  icon: HabitIcon | null;
  color: HabitColor | null;
  size?: "sm" | "md";
  className?: string;
  /** A habit to break: with no icon of its own it wears a shield instead of a letter. */
  breaking?: boolean;
}

/**
 * The habit's icon on its colour, or the first letter of its name when it has no icon. Decorative: the name always sits next
 * to it, so screen readers skip it.
 */
export function HabitBadge({ name, icon, color, size = "md", className, breaking }: HabitBadgeProps) {
  const Icon = icon ? HABIT_ICONS[icon].Icon : breaking ? ShieldCheck : null;
  return (
    <span
      aria-hidden
      data-testid="habit-badge"
      data-icon={icon ?? undefined}
      data-color={color ?? undefined}
      className={cn(
        "flex shrink-0 select-none items-center justify-center rounded-xl font-semibold",
        size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm",
        color ? HABIT_COLORS[color].badge : NEUTRAL_BADGE,
        className
      )}
    >
      {Icon ? <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-[18px] w-[18px]"} /> : (name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}
