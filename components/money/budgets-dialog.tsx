"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { amountText, bumpMoney, currencySymbol, OVERALL, parseAmount, setMoneyMeta, type MoneyMeta } from "@/lib/money";
import { CategoryBadge } from "./category-badge";
import { tr } from "@/lib/i18n";

/** Set the overall monthly budget and any per-category ones. An empty box means no budget. */
export function BudgetsDialog({ open, onOpenChange, meta }: { open: boolean; onOpenChange: (o: boolean) => void; meta: MoneyMeta }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">{open && <BudgetsForm meta={meta} onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function BudgetsForm({ meta, onClose }: { meta: MoneyMeta; onClose: () => void }) {
  const current = new Map(meta.budgets.map((b) => [b.category, b.amount]));
  const cats = meta.categories.filter((c) => c.kind === "Expense" && (!c.hidden || current.has(c.key)));
  const [values, setValues] = React.useState<Record<string, string>>(() => Object.fromEntries([[OVERALL, ""], ...cats.map((c) => [c.key, ""])].map(([k]) => [k, current.has(k) ? amountText(current.get(k)!) : ""])));
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const symbol = currencySymbol(meta.currency);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const changes: { category: string; amount: number | null }[] = [];
    for (const [key, text] of Object.entries(values)) {
      const amount = text.trim() === "" ? null : parseAmount(text);
      if (text.trim() !== "" && amount === null) return setError(tr("Budgets must be amounts above 0, with at most 2 decimals."));
      if ((current.get(key) ?? null) !== amount) changes.push({ category: key, amount });
    }
    setBusy(true);
    setError(undefined);
    try {
      let last: MoneyMeta | null = null;
      for (const c of changes) last = await api.put<MoneyMeta>("/money/budgets", c);
      if (last) setMoneyMeta(last);
      bumpMoney();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t save the budgets. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const row = (key: string, label: React.ReactNode, badge: React.ReactNode, strong?: boolean) => (
    <li key={key} className="flex items-center gap-3 border-b py-2.5 last:border-0">
      {badge}
      <label htmlFor={`budget-${key}`} className={strong ? "flex-1 font-semibold" : "flex-1 text-[15px]"}>{label}</label>
      <span className="flex h-10 w-36 items-center gap-1.5 rounded-xl border border-input bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <span className="text-muted-foreground" aria-hidden>{symbol}</span>
        <input id={`budget-${key}`} inputMode="decimal" placeholder={tr("No budget")} value={values[key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} className="w-full min-w-0 bg-transparent text-[15px] outline-none" />
      </span>
    </li>
  );

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle>{tr("Monthly budgets")}</DialogTitle>
        <DialogDescription>{tr("Each runs from the 1st to the last day of the month. Leave a box empty for no budget. Bars turn amber at 80% and red at 100%.")}</DialogDescription>
      </DialogHeader>
      <ul className="-mt-1">
        {row(OVERALL, tr("Overall (all spending)"), <span className="h-7 w-7" aria-hidden />, true)}
        {cats.map((c) => row(c.key, c.name, <CategoryBadge icon={c.icon} color={c.color} size="sm" />))}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : tr("Save budgets")}</Button>
      </DialogFooter>
    </form>
  );
}
