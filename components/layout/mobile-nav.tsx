"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isActive, navItems } from "./nav-items";
import { tr } from "@/lib/i18n";

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav aria-label={tr("Main")} className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
      {navItems.map(({ label, href, icon: Icon }) => {
        const active = isActive(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[11px] sm:text-xs", active ? "font-semibold text-success" : "text-muted-foreground")}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {tr(label)}
          </Link>
        );
      })}
    </nav>
  );
}
