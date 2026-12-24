"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Plus, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionError } from "@/components/ui/section-note";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatMoney, useMoneyMeta, type MoneyKind, type TodayMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { GoalBadge } from "@/components/savings/parts";
import { EntryDialog, type EntryDialogTarget } from "./entry-dialog";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

export function MoneyIcon() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
      <Wallet className="h-4 w-4" aria-hidden />
    </span>
  );
}

/** Money on the Today page: spent today, what's left of the month's budget, and quick buttons to add. */
export function MoneyCard() {
  const { version } = useMoneyMeta();
  const [day, setDay] = React.useState<TodayMoney>();
  const [failed, setFailed] = React.useState(false);
  const [dialog, setDialog] = React.useState<EntryDialogTarget | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    api.get<TodayMoney>("/money/today").then((d) => !cancelled && (setDay(d), setFailed(false)), () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (failed && !day) return <SectionError title={tr("Money")} />;
  if (!day) {
    return (
      <Card className="flex flex-col gap-3" aria-busy="true">
        <span className="sr-only" role="status">{tr("Loading money…")}</span>
        <div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-5 w-20" /></div>
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 rounded-xl" />
      </Card>
    );
  }

  const add = (kind: MoneyKind) => setDialog({ mode: "new", kind });
  const b = day.budget;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <MoneyIcon />
          <h2 className="text-lg font-semibold">{tr("Money")}</h2>
        </div>
        <Link href="/money" className="text-sm text-muted-foreground hover:text-foreground">{tr("This month →")}</Link>
      </div>
      <div>
        <p className="font-display text-[28px] font-bold leading-tight">{formatMoney(day.spentToday, day.currency)}</p>
        <p className="text-sm text-muted-foreground">
          {tr("spent today")}{day.earnedToday ? ` · ${tr("{amount} in", { amount: formatMoney(day.earnedToday, day.currency, { sign: true }) })}` : ""}
        </p>
      </div>
      {b ? (
        <div>
          <p className="text-sm">
            {b.left >= 0
              ? trx("<b>{amount}</b> left of this month’s budget", { b: (s) => <b className="font-semibold">{s}</b> }, { amount: formatMoney(b.left, day.currency, { whole: true }) })
              : trx("<b>{amount}</b> over this month’s budget", { b: (s) => <b className="font-semibold text-red-700 dark:text-red-400">{s}</b> }, { amount: formatMoney(-b.left, day.currency, { whole: true }) })}
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={tr("This month’s budget")} aria-valuenow={Math.min(100, b.percent)} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn("h-full rounded-full", b.percent >= 100 ? "bg-red-600 dark:bg-red-400" : b.percent >= 80 ? "bg-amber-500" : "bg-primary dark:bg-success")} style={{ width: `${Math.min(100, b.percent)}%` }} />
          </div>
        </div>
      ) : (
        !day.started && <p className="text-sm text-muted-foreground">{tr("Track what you spend and earn, and see where it goes.")}</p>
      )}
      {day.goal && (
        <Link href={day.goal.pace === "reached" ? "/money/goals" : `/money/goals/${day.goal.id}`} className="flex items-center gap-2.5 border-t pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <GoalBadge icon={day.goal.icon} color={day.goal.color} size="sm" />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block truncate">{day.goal.pace === "reached" ? tr("{name}: you have enough", { name: day.goal.name }) : tr("{name} is {percent}% there", { name: day.goal.name, percent: day.goal.percent })}</span>
            <span className="block text-muted-foreground">{day.goal.pace === "reached" ? tr("Finish the goal") : `${tr("{amount} to go", { amount: formatMoney(day.goal.toGo, day.currency) })}${day.goal.pace === "behind" ? ` · ${tr("behind")}` : ""}`}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Link>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => add("Expense")} className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border bg-secondary text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Plus className="h-4 w-4" aria-hidden /> {tr("Expense")}
        </button>
        <button type="button" onClick={() => add("Income")} className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border bg-secondary text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Plus className="h-4 w-4" aria-hidden /> {tr("Income")}
        </button>
      </div>
      <EntryDialog target={dialog} onClose={() => setDialog(null)} today={day.today} />
    </Card>
  );
}
