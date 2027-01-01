"use client";

import * as React from "react";
import Link from "next/link";
import { PiggyBank, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalsSkeletonBody } from "@/components/skeletons/page-skeletons";
import { formatDay, formatLongDate, formatMonth, formatShortDate } from "@/lib/format";
import { bumpMoney, formatMoney, useMoneyMeta } from "@/lib/money";
import { paceText, type Goal, type GoalsView } from "@/lib/savings";
import { useApi } from "@/lib/use-api";
import { FinishDialog } from "./finish-dialog";
import { GoalDialog } from "./goal-dialog";
import { MoveDialog, type MoveTarget } from "./move-dialog";
import { GoalBadge, GoalBar, MoneyTabs, PaceChip } from "./parts";
import { tr, trn } from "@/lib/i18n";

/** Money → Goals: every goal, what went in this month, and what schedules add next. */
export function GoalsList() {
  const { version } = useMoneyMeta();
  const { data: view, error } = useApi<GoalsView>("/money/goals", version);
  const [form, setForm] = React.useState<{ goal?: Goal } | null>(null);
  const [move, setMove] = React.useState<MoveTarget | null>(null);
  const [finish, setFinish] = React.useState<Goal | null>(null);

  const full = view ? view.goals.length >= view.limits.maxOpen : false;
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{view ? formatLongDate(view.today) : " "}</p>
          <h1 className="mt-1 text-3xl font-semibold md:text-[40px] md:leading-tight">{tr("Goals")}</h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <MoneyTabs active="goals" className="w-full sm:w-auto" />
          <Button className="w-full sm:w-auto" disabled={!view || full} title={full ? tr("You can have up to {n} goals open at once", { n: view!.limits.maxOpen }) : undefined} onClick={() => setForm({})}>{tr("+ New goal")}</Button>
        </div>
      </header>

      {error && !view ? (
        <EmptyState icon={PiggyBank} title={tr("Couldn’t load your goals")} description={error} action={<Button onClick={() => bumpMoney()}>{tr("Try again")}</Button>} />
      ) : !view ? (
        <GoalsSkeletonBody />
      ) : view.goals.length === 0 && view.finished.length === 0 ? (
        <Card className="px-5 py-8 md:px-7">
          <EmptyState icon={PiggyBank} title={tr("What are you saving for?")} description={tr("Name a goal and how much it takes. Loop keeps the count, tells you if you’ll make your date, and keeps that money out of what’s free to spend.")} action={<Button onClick={() => setForm({})}>{tr("+ Add your first goal")}</Button>} />
        </Card>
      ) : (
        <Body view={view} onAdd={(goal) => setMove({ goal, way: "Add" })} onFinish={setFinish} />
      )}

      {view && (
        <>
          <GoalDialog open={!!form} goal={form?.goal} onClose={() => setForm(null)} today={view.today} currency={view.currency} />
          <MoveDialog target={move} onClose={() => setMove(null)} today={view.today} currency={view.currency} free={view.month.tracked ? view.month.free : null} />
          <FinishDialog goal={finish} onClose={() => setFinish(null)} currency={view.currency} onKeep={(goal) => setForm({ goal })} />
        </>
      )}
    </>
  );
}

function Figure({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <Card className="flex flex-[1_1_40%] flex-col gap-1 px-5 py-4 first:basis-full">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="whitespace-nowrap font-display text-2xl font-bold leading-tight sm:text-[28px]">{value}</p>
      <p className="text-[13px] text-muted-foreground">{caption}</p>
    </Card>
  );
}

function Body({ view, onAdd, onFinish }: { view: GoalsView; onAdd: (g: Goal) => void; onFinish: (g: Goal) => void }) {
  const cur = view.currency;
  const whole = (n: number) => formatMoney(n, cur, { whole: true });
  const m = view.month;
  const monthName = formatMonth(view.today.slice(0, 7)).split(" ")[0]!;
  const count = view.goals.length;
  const freeParts = [tr("{amount} left", { amount: whole(m.left + (m.carried ?? 0)) }), m.setAside > 0 && tr("minus {amount} set aside", { amount: whole(m.setAside) }), m.setAside < 0 && tr("plus {amount} taken out", { amount: whole(-m.setAside) }), m.released > 0 && tr("plus {amount} from finished goals", { amount: whole(m.released) })].filter(Boolean).join(" ");
  return (
    <>
      {/* on a phone the last two share a row, unless an amount is too long for half of it */}
      <div className="flex flex-wrap gap-3 sm:grid sm:grid-cols-3 md:gap-4" data-testid="goal-figures">
        <Figure label={tr("Saved in goals")} value={whole(view.saved)} caption={count ? trn(count, "of {amount} across {n} goal", "of {amount} across {n} goals", { amount: whole(view.target) }) : tr("No open goals")} />
        <Figure label={m.setAside < 0 ? tr("Taken out in {month}", { month: monthName }) : tr("Set aside in {month}", { month: monthName })} value={whole(Math.abs(m.setAside))} caption={m.income > 0 && m.setAside > 0 ? tr("{percent}% of this month’s income", { percent: Math.round((m.setAside / m.income) * 100) }) : tr("Added minus taken out")} />
        <Figure label={tr("Free to spend")} value={m.tracked ? whole(m.free) : "–"} caption={m.tracked ? freeParts : tr("Shows once you log income and spending")} />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="flex min-w-0 flex-col gap-4" aria-label={tr("Goals")}>
          {view.goals.map((g) => <GoalCard key={g.id} goal={g} currency={cur} onAdd={() => onAdd(g)} onFinish={() => onFinish(g)} />)}
          {count === 0 && <li><Card className="text-sm text-muted-foreground">{tr("Every goal is finished. Start a new one whenever you like.")}</Card></li>}
        </ul>
        <aside className="flex min-w-0 flex-col gap-6">
          {count > 0 && (
            <Card className="px-5 py-5">
              <h2 className="text-lg font-semibold">{tr("Next to set aside")}</h2>
              {view.next.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">{tr("Nothing on a schedule. Edit a goal and turn on “Set aside automatically” to keep it going.")}</p>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">{tr("Loop records these on their day. You move the money in your bank.")}</p>
                  <ul className="mt-2">
                    {view.next.map((n) => (
                      <li key={n.goalId} className="flex items-center gap-3 border-b py-2.5 last:border-0">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px]">{n.name}</span>
                          <span className="block truncate text-[13px] text-muted-foreground">{formatShortDate(n.date)} · {n.label}</span>
                        </span>
                        <span className="whitespace-nowrap text-[15px] font-semibold tabular-nums">{formatMoney(n.amount, cur)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          )}
          {view.finished.length > 0 && (
            <Card className="px-5 py-5">
              <h2 className="text-lg font-semibold">{tr("Finished")}</h2>
              <ul className="mt-1">
                {view.finished.map((g) => (
                  <li key={g.id} className="border-b last:border-0">
                    <Link href={`/money/goals/${g.id}`} className="flex items-center gap-3 rounded-lg py-2.5 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <GoalBadge icon={g.icon} color={g.color} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{g.name}</span>
                        <span className="block text-[13px] text-muted-foreground">{formatMoney(g.finished!.cost ?? g.finished!.amount, cur)} · {formatMonth(g.finished!.on.slice(0, 7))}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}

function GoalCard({ goal: g, currency, onAdd, onFinish }: { goal: Goal; currency: string; onAdd: () => void; onFinish: () => void }) {
  const s = g.status;
  const reached = s.pace === "reached";
  return (
    <li>
      {/* the whole card opens the goal; its buttons sit above that link */}
      <Card className="relative px-5 py-5 transition-colors hover:border-input md:px-6">
        <div className="flex items-center gap-3">
          <GoalBadge icon={g.icon} color={g.color} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">
              <Link href={`/money/goals/${g.id}`} className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">{g.name}</Link>
            </h2>
            <p className="text-[13px] text-muted-foreground">{reached && g.reachedOn ? tr("Reached {date}", { date: formatDay(g.reachedOn) }) : g.date ? tr("By {date}", { date: formatDay(g.date) }) : tr("No date")}</p>
          </div>
          <PaceChip pace={s.pace} />
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-3">
          <p><span className="font-display text-2xl font-bold">{formatMoney(s.saved, currency)}</span> <span className="text-sm text-muted-foreground">{tr("of {target}", { target: formatMoney(g.target, currency) })}</span></p>
          <p className="text-[15px] font-semibold tabular-nums">{s.percent}%</p>
        </div>
        <GoalBar name={g.name} percent={s.percent} pace={s.pace} className="mt-2" />
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0 text-[13px] text-muted-foreground">
            {g.schedule?.next && <p className="flex items-center gap-1.5"><Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden />{formatMoney(g.schedule.amount, currency)} · {g.schedule.label}</p>}
            <p className="mt-0.5">{paceText(g, currency)}</p>
          </div>
          {reached
            ? <Button className="relative min-h-10 px-4 text-sm" onClick={onFinish} aria-label={tr("Finish {name}", { name: g.name })}>{tr("Finish")}</Button>
            : <Button variant="outline" className="relative min-h-10 px-4 text-sm" onClick={onAdd} aria-label={tr("Add to {name}", { name: g.name })}>{tr("+ Add")}</Button>}
        </div>
      </Card>
    </li>
  );
}
