"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarCheck2, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { reviewTitle, signed, type ReviewToday } from "@/lib/review";
import { useSettings } from "@/lib/settings-context";
import { hm } from "@/lib/sleep";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { better, Delta } from "./parts";
import { tr } from "@/lib/i18n";

/** On Today: last week's review for the first days of a new week, until it's opened or closed, and this week's focus. */
export function ReviewTodayCards({ today, className }: { today: string; className?: string }) {
  const { settings } = useSettings();
  const { data } = useApi<ReviewToday>("/review/today", today);
  const [closed, setClosed] = React.useState<string | null>(null);

  const card = settings.reviewOnToday && data?.card && data.card.week !== closed ? data.card : null;
  const focus = data?.focus ?? null;
  if (!card && !focus) return null;

  const close = (week: string) => {
    setClosed(week);
    api.put(`/review/${week}`, { seen: true }).catch(() => {
      setClosed(null);
      notify(tr("Couldn’t save that. Check your connection."));
    });
  };

  const row = (label: string, value: string, delta: number | null | undefined, change: (n: number) => string) => (
    <div className="flex items-baseline justify-between gap-3">
      <dt>{label}</dt>
      <dd className="font-semibold">
        {value}
        {delta != null && delta !== 0 && <span className="ml-1.5 text-sm"><Delta good={better(delta)}>{change(delta)}</Delta></span>}
      </dd>
    </div>
  );

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {card && (
        <Card role="region" aria-labelledby="your-week-title" className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-success"><CalendarCheck2 className="h-[18px] w-[18px]" aria-hidden /></span>
            <h2 id="your-week-title" className="text-lg font-semibold">{tr("Your week")}</h2>
            <button
              type="button"
              aria-label={tr("Close your week")}
              onClick={() => close(card.week)}
              className="-mr-2 ml-auto flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="text-sm text-muted-foreground">{tr("{dates} is ready to look back on.", { dates: reviewTitle(card) })}</p>
          <dl className="flex flex-col gap-1.5 text-[15px]">
            {card.habits?.percent != null && row(tr("Habits"), `${card.habits.percent}%`, card.habits.delta, (n) => tr("{change} pts", { change: signed(n) }))}
            {card.sleep && row(tr("Sleep a day"), hm(card.sleep.averageMinutes), card.sleep.delta, (n) => signed(n, hm))}
            {card.tasks && row(tr("To-dos done"), String(card.tasks.done), card.tasks.delta, (n) => signed(n))}
          </dl>
          <Button asChild className="mt-1"><Link href={`/review?week=${card.week}`}>{tr("Open review")}</Link></Button>
        </Card>
      )}
      {focus && (
        <Card role="region" aria-labelledby="focus-title" className="border-accent-border bg-accent p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-success"><Target className="h-[18px] w-[18px]" aria-hidden /></span>
            <h2 id="focus-title" className="text-lg font-semibold">{tr("This week’s focus")}</h2>
          </div>
          <p className="mt-2.5 whitespace-pre-line break-words text-[15px]">{focus.text}</p>
          <Link href={`/review?week=${focus.week}#focus`} className="mt-2 inline-block rounded-md text-sm text-accent-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{tr("Edit in your weekly review")}</Link>
        </Card>
      )}
    </div>
  );
}
