"use client";

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatMoney, useMoneyMeta } from "@/lib/money";
import type { GoalsView } from "@/lib/savings";
import { useApi } from "@/lib/use-api";
import { GoalBadge, GoalBar } from "./parts";

const SHOWN = 3;
const WORD = { reached: "reached", onTrack: "on track", behind: "behind", late: "date passed", noDate: "", unknown: "" } as const;

/** Beside Budgets on the Money page: the first few goals. */
export function GoalsCard() {
  const { version } = useMoneyMeta();
  const { data: view } = useApi<GoalsView>("/money/goals", version);
  if (!view) return null;
  const rest = view.goals.length - SHOWN;
  return (
    <Card className="px-5 py-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Goals</h2>
        <Link href="/money/goals" className="flex min-h-9 items-center rounded-xl px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{view.goals.length ? "See all" : "Add one"}</Link>
      </div>
      {view.goals.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Save up for something: a trip, a phone, an emergency fund.</p>
      ) : (
        <>
          <ul>
            {view.goals.slice(0, SHOWN).map((g) => (
              <li key={g.id} className="border-b last:border-0">
                <Link href={`/money/goals/${g.id}`} className="block rounded-lg py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-center gap-2.5">
                    <GoalBadge icon={g.icon} color={g.color} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{g.name}</span>
                      <span className="block text-[13px] text-muted-foreground">{formatMoney(g.status.saved, view.currency, { whole: true })} of {formatMoney(g.target, view.currency, { whole: true })}{WORD[g.status.pace] && ` · ${WORD[g.status.pace]}`}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{g.status.percent}%</span>
                  </span>
                  <GoalBar name={g.name} percent={g.status.percent} pace={g.status.pace} className="mt-2" />
                </Link>
              </li>
            ))}
          </ul>
          {rest > 0 && <p className="mt-2 text-sm text-muted-foreground">{rest} more goal{rest === 1 ? "" : "s"}.</p>}
        </>
      )}
    </Card>
  );
}
