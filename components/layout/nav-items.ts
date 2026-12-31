import { BarChart3, CircleCheck, ListChecks, ListTodo, SlidersHorizontal, Wallet, type LucideIcon } from "lucide-react";
import { msg } from "@/lib/i18n";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** The weekly review has no tab of its own: it belongs to Analytics. */
export const isActive = (href: string, pathname: string) => pathname === href || (href === "/analytics" && pathname === "/review") || (href === "/money" && pathname.startsWith("/money/"));

export const navItems: NavItem[] = [
  { label: msg("Today"), href: "/", icon: CircleCheck },
  { label: msg("To-dos"), href: "/tasks", icon: ListTodo },
  { label: msg("Money"), href: "/money", icon: Wallet },
  { label: msg("Analytics"), href: "/analytics", icon: BarChart3 },
  { label: msg("Habits"), href: "/habits", icon: ListChecks },
  { label: msg("Settings"), href: "/settings", icon: SlidersHorizontal },
];
