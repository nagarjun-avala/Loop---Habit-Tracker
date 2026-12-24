"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { amountText, bumpMoney, formatMoney, parseAmount, useMoneyMeta } from "@/lib/money";
import type { Goal, GoalView } from "@/lib/savings";
import { cn } from "@/lib/utils";
import { GoalBadge, selectClass } from "./parts";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

type How = "bought" | "close" | "keep";

interface FinishDialogProps {
  goal: Goal | null;
  onClose: () => void;
  currency: string;
  onSaved?: (view: GoalView) => void;
  /** "Keep saving": the caller opens the goal's form to raise the target. */
  onKeep?: (goal: Goal) => void;
}

/** Close a goal: log the purchase, just close it, or carry on with a higher target. */
export function FinishDialog({ goal, onClose, ...props }: FinishDialogProps) {
  return (
    <Dialog open={!!goal} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">{goal && <FinishForm goal={goal} onClose={onClose} {...props} />}</DialogContent>
    </Dialog>
  );
}

function FinishForm({ goal, onClose, currency, onSaved, onKeep }: Omit<FinishDialogProps, "goal"> & { goal: Goal }) {
  const { meta } = useMoneyMeta();
  const { saved, pace } = goal.status;
  const reached = pace === "reached";
  const [how, setHow] = React.useState<How>(reached ? "bought" : "close");
  const [cost, setCost] = React.useState(amountText(saved || goal.target));
  const [place, setPlace] = React.useState("shopping");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const money = (n: number) => formatMoney(n, currency);
  const costMinor = parseAmount(cost);
  const rest = costMinor === null ? null : saved - costMinor;
  const cats = (meta?.categories ?? []).filter((c) => c.kind === "Expense" && !c.hidden);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (how === "keep") {
      onClose();
      onKeep?.(goal);
      return;
    }
    if (how === "bought" && costMinor === null) return setError(tr("Enter what it cost, with at most 2 decimals."));
    // "category" or "category>subcategory"; a hidden Shopping falls back to the first in the list
    const picked = cats.some((c) => c.key === place.split(">")[0]) ? place : (cats[0]?.key ?? "other");
    const [category, subcategory] = picked.split(">");
    setBusy(true);
    setError(undefined);
    try {
      const view = await api.post<GoalView>(`/money/goals/${goal.id}/finish`, how === "bought" ? { how, cost: costMinor, category, subcategory: subcategory ?? null } : { how });
      bumpMoney();
      onSaved?.(view);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t finish the goal. Try again."));
      setBusy(false);
    }
  };

  const option = (value: How, title: string, text: string, more?: React.ReactNode) => (
    <div className={cn("rounded-2xl border", how === value && "border-2 border-primary bg-accent")}>
      <label className="flex cursor-pointer items-start gap-3 p-4">
        <input type="radio" name="how" value={value} checked={how === value} onChange={() => (setHow(value), setError(undefined))} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
        <span>
          <span className="block text-[15px] font-semibold">{title}</span>
          <span className="block text-sm text-muted-foreground">{text}</span>
        </span>
      </label>
      {how === value && more && <div className="px-4 pb-4">{more}</div>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader>
        <div className="flex items-center gap-3.5 text-left">
          <GoalBadge icon={goal.icon} color={goal.color} size="lg" />
          <div className="min-w-0">
            <DialogTitle>{reached ? tr("You did it") : tr("Close this goal")}</DialogTitle>
            <DialogDescription className="break-words">{tr("{saved} saved for {name}", { saved: money(saved), name: goal.name })}</DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={tr("How to finish")}>
        {option("bought", tr("I bought it"), tr("Logs the purchase as an expense and closes the goal."), (
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <Field label={tr("What it cost")} htmlFor="finish-cost">
              <Input id="finish-cost" inputMode="decimal" autoComplete="off" value={cost} onChange={(e) => (setCost(e.target.value), setError(undefined))} />
            </Field>
            <Field label={tr("Category")} htmlFor="finish-category">
              <select id="finish-category" value={place} onChange={(e) => setPlace(e.target.value)} className={selectClass}>
                {cats.map((c) => (
                  <React.Fragment key={c.key}>
                    <option value={c.key}>{c.name}</option>
                    {c.subcategories.filter((s) => !s.hidden).map((s) => <option key={s.key} value={`${c.key}>${s.key}`}>{c.name} › {s.name}</option>)}
                  </React.Fragment>
                ))}
              </select>
            </Field>
          </div>
        ))}
        {option("close", tr("Close it without a purchase"), saved > 0 ? tr("The {amount} goes back to free to spend.", { amount: money(saved) }) : tr("It moves to Finished with its history."))}
        {reached && onKeep && option("keep", tr("Keep saving"), tr("Raise the target and carry on."))}
      </div>
      {how === "bought" && rest !== null && rest !== 0 && (
        <p className="mt-4 rounded-xl bg-accent px-3.5 py-3 text-sm" aria-live="polite">
          {rest > 0
            ? trx("<b>{amount}</b> is left over and goes back to free to spend.", { b: (s) => <b>{s}</b> }, { amount: money(rest) })
            : trx("The goal covers {saved}. The other <b>{amount}</b> comes out of this month.", { b: (s) => <b>{s}</b> }, { saved: money(saved), amount: money(-rest) })}
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>{tr("Not now")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : how === "keep" ? tr("Raise the target") : tr("Finish goal")}</Button>
      </DialogFooter>
    </form>
  );
}
