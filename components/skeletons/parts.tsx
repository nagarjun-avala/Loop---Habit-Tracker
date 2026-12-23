"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

// Name widths for placeholder rows, so a list of them looks like real, uneven text rather than a barcode.
const NAME_WIDTHS = ["w-[46%]", "w-[34%]", "w-[58%]", "w-[40%]", "w-[52%]", "w-[30%]"];
const DETAIL_WIDTHS = ["w-[24%]", "w-[32%]", "w-[20%]", "w-[28%]", "w-[18%]", "w-[26%]"];
export const nameWidth = (i: number) => NAME_WIDTHS[i % NAME_WIDTHS.length]!;
export const detailWidth = (i: number) => DETAIL_WIDTHS[i % DETAIL_WIDTHS.length]!;

/** Says "Loading" once to screen readers; every block around it is hidden from them. */
export function LoadingAnnouncement({ what }: { what: string }) {
  return (
    <span role="status" className="sr-only">
      {tr("Loading {what}…", { what })}
    </span>
  );
}

/** Matches PageHeader: eyebrow, big title, and the theme toggle plus a main button on the right. */
export function HeaderSkeleton({ buttons = 2, titleWidth = "w-72 md:w-[420px]" }: { buttons?: 0 | 1 | 2; titleWidth?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col">
        <Skeleton className="h-4 w-32" />
        {/* title line heights: 36px on phones, 50px from md */}
        <Skeleton className={cn("mt-2.5 h-8 max-w-full md:h-11", titleWidth)} />
      </div>
      {buttons > 0 && (
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          {buttons > 1 && <Skeleton className="h-11 w-[122px] rounded-xl" />}
        </div>
      )}
    </div>
  );
}

/** Matches StatCard. */
export function StatCardSkeleton({ highlight }: { highlight?: boolean }) {
  // on the green card, plain grey blocks almost vanish (dark mode especially), so they take the card's border colour
  const tint = highlight ? "bg-accent-border" : undefined;
  return (
    <Card className={cn("p-4 md:p-6", highlight && "border-accent-border bg-accent")}>
      <Skeleton className={cn("h-4 w-24", tint)} />
      <Skeleton className={cn("my-2 h-8 w-20 md:my-2.5 md:h-11 md:w-28", tint)} />
      <Skeleton className={cn("h-3.5 w-32 max-w-full", tint)} />
    </Card>
  );
}

export function StatGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-6">
      <StatCardSkeleton />
      <StatCardSkeleton />
      <StatCardSkeleton />
      <StatCardSkeleton highlight />
    </div>
  );
}

/** Matches a SectionCard's title and description, with the body passed in. */
export function SectionCardSkeleton({ className, titleWidth = "w-32", children }: { className?: string; titleWidth?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("px-5 py-6 md:px-7", className)}>
      <Skeleton className={cn("h-6", titleWidth)} />
      <Skeleton className="mt-2 h-4 w-3/4" />
      <div className="mt-5">{children}</div>
    </Card>
  );
}

/** Matches HabitRow on Today: check circle, badge, name and detail, last-7-days dots and streak. */
export function HabitRowSkeleton({ index }: { index: number }) {
  return (
    <li className="flex items-center gap-3 border-b border-muted py-2.5 last:border-0 md:gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center">
        <Skeleton className="h-[30px] w-[30px] rounded-full" />
      </div>
      <Skeleton className="h-9 w-9 shrink-0 rounded-xl max-[359px]:hidden lg:max-xl:hidden" />
      <div className="min-w-0 flex-1">
        <Skeleton className={cn("h-4", nameWidth(index))} />
        <Skeleton className={cn("mt-2 h-3.5", detailWidth(index))} />
      </div>
      <div className="hidden gap-1.5 sm:flex" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-2.5 w-2.5 rounded-full" />
        ))}
      </div>
      <div className="hidden w-[100px] shrink-0 justify-end sm:flex">
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
    </li>
  );
}

/** A group heading ("MORNING") and a few habit rows. */
export function HabitGroupSkeleton({ rows, start = 0, first }: { rows: number; start?: number; first?: boolean }) {
  return (
    <div>
      <Skeleton className={cn("mb-3 h-3.5 w-20", first ? "mt-[22px]" : "mt-6")} />
      <ul>
        {Array.from({ length: rows }, (_, i) => (
          <HabitRowSkeleton key={i} index={start + i} />
        ))}
      </ul>
    </div>
  );
}
