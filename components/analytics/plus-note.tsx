"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";

/** Shown when a Free account picks something that comes with Loop Plus. Nothing changes until they choose a plan. */
export function PlusNote({ children, onClose, floating }: { children: React.ReactNode; onClose: () => void; floating?: boolean }) {
  const note = (
    <div role="note" className={floating ? "absolute right-0 top-2 w-full rounded-2xl border bg-card px-4 py-3.5 text-sm shadow-lg sm:w-[22rem]" : "mt-3 w-full rounded-2xl border bg-card px-4 py-3.5 text-sm sm:max-w-sm"}>
      <p className="leading-relaxed">{children}</p>
      <div className="mt-3 flex gap-2">
        <Button asChild className="min-h-9 px-4 text-sm">
          <Link href="/settings#plan">{tr("See plans")}</Link>
        </Button>
        <Button variant="outline" className="min-h-9 px-4 text-sm" onClick={onClose}>
          {tr("Not now")}
        </Button>
      </div>
    </div>
  );
  // floating: drops over the content below (under a range picker) instead of pushing it down
  return floating ? <div className="relative z-20 h-0">{note}</div> : note;
}
