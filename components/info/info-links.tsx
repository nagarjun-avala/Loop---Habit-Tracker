"use client";

import Link from "next/link";
import { INFO_PAGES } from "@/lib/site-info";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

/** The About / Pricing / Contact / Terms / Privacy / Refunds links, for page footers. */
export function InfoLinks({ className }: { className?: string }) {
  return (
    <nav aria-label={tr("About Loop")} className={cn("flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-muted-foreground", className)}>
      {INFO_PAGES.map((p) => (
        <Link key={p.href} href={p.href} className="rounded hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {tr(p.label)}
        </Link>
      ))}
    </nav>
  );
}
