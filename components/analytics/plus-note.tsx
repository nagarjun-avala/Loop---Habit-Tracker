"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Shown when a Free account picks something that comes with Loop Plus. Nothing changes until they choose a plan. */
export function PlusNote({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div role="note" className="ml-auto mt-3 w-full rounded-2xl border bg-card px-4 py-3.5 text-sm shadow-lg sm:max-w-sm">
      <p className="leading-relaxed">{children}</p>
      <div className="mt-3 flex gap-2">
        <Button asChild className="min-h-9 px-4 text-sm">
          <Link href="/settings#plan">See plans</Link>
        </Button>
        <Button variant="outline" className="min-h-9 px-4 text-sm" onClick={onClose}>
          Not now
        </Button>
      </div>
    </div>
  );
}
