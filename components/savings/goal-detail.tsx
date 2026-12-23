"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { GoalSkeletonBody } from "@/components/skeletons/page-skeletons";
import { api } from "@/lib/api";
import { formatDay, formatShortDate } from "@/lib/format";
import { bumpMoney, formatMoney, useMoneyMeta } from "@/lib/money";
import { moveLabel, paceText, type GoalView, type SavingsMove } from "@/lib/savings";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { FinishDialog } from "./finish-dialog";
import { GoalChart } from "./goal-chart";
import { GoalDialog } from "./goal-dialog";
import { MoveDialog, type MoveTarget } from "./move-dialog";
import { GoalBadge, GoalBar, PaceChip } from "./parts";
import { midSentence, tr } from "@/lib/i18n";

const MOVES_SHOWN = 8;
const yearOf = (d: string) => d.slice(0, 4);

/** One goal: how far it is, where it's heading, its schedule and every amount in and out. */
export function GoalDetail({ id }: { id: string }) {
  const { version } = useMoneyMeta();
  const router = useRouter();
  const { data: view, error } = useApi<GoalView>(`/money/goals/${id}`, version);
  const [editing, setEditing] = React.useState(false);
  const [move, setMove] = React.useState<MoveTarget | null>(null);
  const [finishing, setFinishing] = React.useState(false);
  const [undo, setUndo] = React.useState<SavingsMove | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  const back = (
    <Link href="/money/goals" className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {tr("Goals")}
    </Link>
  );
  if (error && !view) return <>{back}<EmptyState icon={PiggyBank} title={tr("Couldn’t open this goal")} description={tr("It may have been deleted, or the connection dropped.")} action={<Button onClick={() => bumpMoney()}>{tr("Try again")}</Button>} /></>;
  if (!view) return <>{back}<GoalSkeletonBody /></>;

  const { goal, currency } = view;
  const s = goal.status;
  const done = goal.finished;
  const money = (n: number) => formatMoney(n, currency);
  const run = async (fn: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await fn();
      bumpMoney();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : tr("That didn’t work. Try again."));
    }
  };
  const restore = async () => {
    if (!undo) return;
    const { amount, date, note, kind } = undo;
    setUndo(null);
    await run(() => api.post(`/money/goals/${goal.id}/moves`, { amount, date, note, kind }));
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        {back}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <GoalBadge icon={goal.icon} color={goal.color} size="lg" />
            <div className="min-w-0">
              <h1 className="break-words text-3xl font-semibold md:text-4xl">{goal.name}</h1>
              <p className="text-sm text-muted-foreground">{goal.date ? tr("{amount} by {date}", { amount: money(goal.target), date: formatDay(goal.date) }) : money(goal.target)}</p>
            </div>
          </div>
          {done ? (
            <Button variant="outline" onClick={() => void run(() => api.post(`/money/goals/${goal.id}/reopen`, {}))}>{tr("Reopen")}</Button>
          ) : (
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <Button variant="outline" onClick={() => setEditing(true)}>{tr("Edit")}</Button>
              <Button variant="outline" disabled={s.saved <= 0} onClick={() => setMove({ goal, way: "Take out" })}>{tr("Take out")}</Button>
              <Button className="flex-1 sm:flex-none" onClick={() => setMove({ goal, way: "Add" })}>{tr("+ Add money")}</Button>
            </div>
          )}
        </header>
        {problem && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{problem}</p>}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="contents min-w-0 flex-col gap-6 lg:flex">
          <Card className="order-1 min-w-0 px-5 py-6 md:px-7">
            {done ? (
              <>
                <p><span className="font-display text-[34px] font-bold leading-tight">{money(done.amount)}</span> <span className="text-sm text-muted-foreground">{tr("saved")}</span></p>
                <p className="text-sm text-muted-foreground">{tr("Finished {date}", { date: formatDay(done.on) })}{done.cost !== null && ` · ${tr("bought for {amount}", { amount: money(done.cost) })}`}</p>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p><span className="font-display text-[34px] font-bold leading-tight">{money(s.saved)}</span> <span className="text-sm text-muted-foreground">{tr("saved")}{s.toGo > 0 && ` · ${tr("{amount} to go", { amount: money(s.toGo) })}`}</span></p>
                  <PaceChip pace={s.pace} />
                </div>
                <GoalBar name={goal.name} percent={s.percent} pace={s.pace} className="mt-3" />
                {s.pace === "reached" && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-3">
                    <p className="text-sm">{tr("You have what you need for {name}.", { name: goal.name })}</p>
                    <Button className="min-h-10 px-4 text-sm" onClick={() => setFinishing(true)}>{tr("Finish")}</Button>
                  </div>
                )}
              </>
            )}
            {view.days.length > 0 && (
              <>
                <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold">{tr("Saved over time")}</h2>
                  {!done && s.finishOn && <p className="text-[13px] text-muted-foreground">{tr("Dotted: if you keep going like this")}</p>}
                </div>
                <GoalChart view={view} />
              </>
            )}
          </Card>
          <div className="order-3 min-w-0"><Moves view={view} onOpen={(m) => setMove({ goal, way: m.amount < 0 ? "Take out" : "Add", move: m })} /></div>
        </div>

        <aside className="order-2 flex min-w-0 flex-col gap-6">
          {!done && s.pace !== "reached" && <PaceCard view={view} onEdit={() => setEditing(true)} />}
          <Card className="flex flex-col items-start gap-1 px-5 py-5">
            <h2 className="text-lg font-semibold">{done ? tr("Delete this goal") : tr("Done with this goal?")}</h2>
            <p className="text-sm text-muted-foreground">{done ? tr("Its history goes with it. A purchase you logged stays in your entries.") : tr("Close it and keep its history, or delete it for good.")}</p>
            <div className="-ml-3 mt-1 flex flex-wrap">
              {!done && <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => setFinishing(true)}>{tr("Close goal")}</Button>}
              <ConfirmDialog
                trigger={<Button variant="ghost" className="min-h-9 px-3 text-sm text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50">{tr("Delete")}</Button>}
                title={tr("Delete {name}?", { name: goal.name })}
                description={<>{tr("Every amount in and out of it is deleted too, so past months will show less set aside. This can’t be undone.")}</>}
                confirmLabel={tr("Delete goal")}
                destructive
                onConfirm={() => void run(async () => { await api.del(`/money/goals/${goal.id}`); router.push("/money/goals"); })}
              />
            </div>
          </Card>
        </aside>
      </div>

      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-foreground px-4 py-3 text-sm text-background shadow-lg md:bottom-8">
          <span>{tr("Deleted {amount}.", { amount: money(Math.abs(undo.amount)) })}</span>
          <button type="button" onClick={() => void restore()} className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{tr("Undo")}</button>
        </div>
      )}

      <GoalDialog open={editing} goal={goal} onClose={() => setEditing(false)} today={view.today} currency={currency} />
      <MoveDialog target={move} onClose={() => setMove(null)} today={view.today} currency={currency} onDeleted={setUndo} />
      <FinishDialog goal={finishing ? goal : null} onClose={() => setFinishing(false)} currency={currency} onKeep={() => setEditing(true)} />
    </>
  );
}

function PaceCard({ view, onEdit }: { view: GoalView; onEdit: () => void }) {
  const { goal, currency } = view;
  const s = goal.status;
  const month = (n: number) => tr("{amount} a month", { amount: formatMoney(n, currency, { whole: true }) });
  const rows: [string, string][] = [];
  if (s.perMonth !== null) rows.push([goal.schedule?.next ? tr("You set aside") : tr("Lately you save"), month(s.perMonth)]);
  if (s.needPerMonth !== null) rows.push([tr("You need"), s.needPerMonth >= s.toGo ? formatMoney(s.toGo, currency) : month(s.needPerMonth)]);
  if (s.finishOn) rows.push([tr("Done by"), formatDay(s.finishOn)]);
  const text = paceText(goal, currency);
  return (
    <Card className="px-5 py-5">
      <h2 className="text-lg font-semibold">{tr("Pace")}</h2>
      {rows.length > 0 && (
        <dl className="mt-1">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 border-b py-2.5 text-[15px] last:border-0">
              <dt>{k}</dt>
              <dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {(s.pace === "behind" || s.pace === "late" || rows.length === 0) && text && <p className="mt-1 text-sm text-muted-foreground">{text}.</p>}
      {goal.schedule?.next ? (
        <p className="mt-3 text-sm text-muted-foreground">{tr("Loop records {amount} ({every}) and stops at the target. Next: {date}.", { amount: formatMoney(goal.schedule.amount, currency), every: midSentence(goal.schedule.label), date: formatShortDate(goal.schedule.next) })}</p>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">{tr("Set an amount aside on a schedule to keep this going on its own.")}</p>
          <Button variant="ghost" className="-ml-3 mt-1 min-h-9 px-3 text-sm" onClick={onEdit}>{tr("Set a schedule")}</Button>
        </div>
      )}
    </Card>
  );
}

function Moves({ view, onOpen }: { view: GoalView; onOpen: (m: SavingsMove) => void }) {
  const [all, setAll] = React.useState(false);
  const { moves, goal, currency, today } = view;
  const shown = all ? moves : moves.slice(0, MOVES_SHOWN);
  return (
    <Card className="px-5 py-6 md:px-7">
      <h2 className="text-lg font-semibold">{tr("Money in and out")}</h2>
      {moves.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{tr("Nothing yet. Add what you put away and it shows here.")}</p>
      ) : (
        <ul className="mt-1">
          {shown.map((m) => {
            const label = moveLabel(m);
            const day = yearOf(m.date) === yearOf(today) ? formatShortDate(m.date) : formatDay(m.date);
            const line = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{label}</span>
                  <span className="block text-[13px] text-muted-foreground">{day}{m.amount < 0 && m.kind !== "Finish" && m.note ? ` · ${tr("taken out")}` : ""}</span>
                </span>
                <span className={cn("whitespace-nowrap text-[15px] font-semibold tabular-nums", m.amount > 0 && "text-success")}>{formatMoney(m.amount, currency, { sign: true })}</span>
              </>
            );
            return (
              <li key={m.id} className="border-b last:border-0">
                {goal.finished ? (
                  <div className="flex items-center gap-3 py-2.5">{line}</div>
                ) : (
                  <button type="button" onClick={() => onOpen(m)} className="flex w-full items-center gap-3 rounded-lg py-2.5 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{line}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {moves.length > MOVES_SHOWN && !all && <Button variant="ghost" className="-ml-3 mt-2 min-h-9 px-3 text-sm" onClick={() => setAll(true)}>{tr("Show {n} more", { n: moves.length - MOVES_SHOWN })}</Button>}
    </Card>
  );
}
