"use client";

import * as React from "react";
import { ChevronDown, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { CategoryBadge } from "@/components/money/category-badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { HABIT_COLORS, HABIT_COLOR_KEYS } from "@/lib/habit-look";
import { bumpMoney, MONEY_ICONS, MONEY_ICON_KEYS, MONEY_ICON_LABELS, setMoneyMeta, useMoneyMeta, type Category, type MoneyKind, type MoneyMeta } from "@/lib/money";
import { formatMoney, REGION_CURRENCY } from "@/lib/money";
import { formatRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { msg, msgs, tr, trn } from "@/lib/i18n";

const CURRENCY_NAMES: Record<string, string> = {
  INR: msg("Indian rupee"), USD: msg("US dollar"), GBP: msg("British pound"), EUR: msg("Euro"), CAD: msg("Canadian dollar"),
  AUD: msg("Australian dollar"), NZD: msg("New Zealand dollar"), SGD: msg("Singapore dollar"), ZAR: msg("South African rand"),
};
const selectClass = "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Settings → Money: the currency, and the categories (hide built-in ones, add and change your own, with subcategories). */
export function MoneySetting() {
  const { meta, error } = useMoneyMeta();
  const [problem, setProblem] = React.useState<string>();
  if (error && !meta) return <p className="text-sm text-muted-foreground">{tr("Couldn’t load money settings.")}</p>;
  if (!meta) return <div aria-busy="true" className="flex flex-col gap-3"><Skeleton className="h-11 w-64" /><Skeleton className="h-40" /></div>;

  const regionCurrency = REGION_CURRENCY[formatRegion()] ?? "INR";
  const run = async (fn: () => Promise<MoneyMeta | unknown>) => {
    setProblem(undefined);
    try {
      const next = await fn();
      if (next && typeof next === "object" && "categories" in next) setMoneyMeta(next as MoneyMeta);
      bumpMoney();
      return true;
    } catch (e) {
      setProblem(e instanceof Error ? e.message : tr("Couldn’t save that. Try again."));
      return false;
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Field label={tr("Currency")} htmlFor="money-currency">
        <select
          id="money-currency"
          className={cn(selectClass, "max-w-sm")}
          value={meta.customCurrency ?? ""}
          onChange={(e) => void run(async () => {
            await api.put("/money/currency", { currency: e.target.value || null });
            return api.get<MoneyMeta>("/money/meta");
          })}
        >
          <option value="">{tr("From my region ({currency})", { currency: `${regionCurrency} · ${tr(CURRENCY_NAMES[regionCurrency] ?? regionCurrency)}` })}</option>
          {meta.currencies.map((c) => <option key={c} value={c}>{c} · {tr(CURRENCY_NAMES[c] ?? c)}</option>)}
        </select>
        <p className="text-sm text-muted-foreground">{tr("Amounts already logged keep their numbers; they aren’t converted. Example: {amount}.", { amount: formatMoney(125000_00, meta.currency, { whole: true }) })}</p>
      </Field>
      <CategoryManager meta={meta} run={run} />
      {problem && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{problem}</p>}
    </div>
  );
}

type Run = (fn: () => Promise<MoneyMeta | unknown>) => Promise<boolean>;

function CategoryManager({ meta, run }: { meta: MoneyMeta; run: Run }) {
  const [kind, setKind] = React.useState<MoneyKind>("Expense");
  const [open, setOpen] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);
  const cats = meta.categories.filter((c) => c.kind === kind);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{tr("Categories")}</p>
          <p className="text-sm text-muted-foreground">{tr("Hide ones you never use. Tap a category to see and add subcategories.")}</p>
        </div>
        <SegmentedControl<MoneyKind> label={tr("Category type")} value={kind} options={msgs("Expense", "Income")} onChange={(k) => (setKind(k), setOpen(null), setAdding(false))} className="w-56" />
      </div>
      <ul className="rounded-2xl border">
        {cats.map((c) => <CategoryRow key={c.key} c={c} open={open === c.key} onToggle={() => setOpen(open === c.key ? null : c.key)} run={run} />)}
      </ul>
      {adding ? (
        <NewCategory kind={kind} run={run} onDone={() => setAdding(false)} />
      ) : (
        <Button type="button" variant="outline" className="self-start" onClick={() => setAdding(true)} disabled={cats.filter((c) => !c.builtin).length >= meta.limits.maxOwnCategories}>
          <Plus className="h-4 w-4" aria-hidden /> {tr("Add a category")}
        </Button>
      )}
    </div>
  );
}

function CategoryRow({ c, open, onToggle, run }: { c: Category; open: boolean; onToggle: () => void; run: Run }) {
  const [newSub, setNewSub] = React.useState("");
  const [name, setName] = React.useState(c.name);
  const hide = (key: string, hidden: boolean) => run(() => api.patch<MoneyMeta>(`/money/categories/${encodeURIComponent(key)}`, { hidden }));
  return (
    <li className="border-b last:border-0">
      <div className={cn("flex items-center gap-3 px-3 py-2", c.hidden && "opacity-60")}>
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-10 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <CategoryBadge icon={c.icon} color={c.color} size="sm" />
          <span className="flex-1 text-[15px]">{c.name}{c.hidden && <span className="ml-2 text-xs text-muted-foreground">{tr("Hidden")}</span>}</span>
          <span className="text-xs text-muted-foreground">{c.subcategories.length ? trn(c.subcategories.length, "{n} subcategory", "{n} subcategories") : ""}</span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={c.hidden ? tr("Show {name}", { name: c.name }) : tr("Hide {name}", { name: c.name })} onClick={() => void hide(c.key, !c.hidden)}>
          {c.hidden ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </Button>
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t bg-muted/30 px-4 py-3">
          {!c.builtin && (
            <div className="flex flex-wrap items-end gap-2">
              <Field label={tr("Name")} htmlFor={`cat-name-${c.key}`} className="flex-1">
                <Input id={`cat-name-${c.key}`} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Button type="button" variant="outline" disabled={!name.trim() || name.trim() === c.name} onClick={() => void run(() => api.patch<MoneyMeta>(`/money/categories/${c.key}`, { name: name.trim() }))}>{tr("Rename")}</Button>
              <Button type="button" variant="ghost" className="text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50" onClick={() => void run(() => api.del<MoneyMeta>(`/money/categories/${c.key}`))}>
                <Trash2 className="h-4 w-4" aria-hidden /> {tr("Delete")}
              </Button>
              <p className="w-full text-[13px] text-muted-foreground">{tr("Deleting keeps everything logged: its entries move to “Other”.")}</p>
            </div>
          )}
          <ul className="flex flex-wrap gap-2" aria-label={tr("{name} subcategories", { name: c.name })}>
            {c.subcategories.map((s) => (
              <li key={s.key} className={cn("flex items-center gap-1 rounded-full border bg-card py-1 pl-3 pr-1 text-sm", s.hidden && "opacity-60")}>
                {s.name}
                <button type="button" aria-label={s.builtin ? (s.hidden ? tr("Show {name}", { name: s.name }) : tr("Hide {name}", { name: s.name })) : tr("Delete {name}", { name: s.name })} onClick={() => void (s.builtin ? hide(s.key, !s.hidden) : run(() => api.del<MoneyMeta>(`/money/categories/${s.key}`)))}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {s.builtin ? (s.hidden ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />) : <Trash2 className="h-3.5 w-3.5" aria-hidden />}
                </button>
              </li>
            ))}
            {c.subcategories.length === 0 && <li className="text-sm text-muted-foreground">{tr("No subcategories yet.")}</li>}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSub.trim()) return;
              void run(() => api.post<MoneyMeta>("/money/categories", { kind: c.kind, name: newSub.trim(), parent: c.key })).then((ok) => ok && setNewSub(""));
            }}
          >
            <Input aria-label={tr("New subcategory in {name}", { name: c.name })} maxLength={40} placeholder={tr("New subcategory")} value={newSub} onChange={(e) => setNewSub(e.target.value)} className="max-w-xs" />
            <Button type="submit" variant="outline" disabled={!newSub.trim()}>{tr("Add")}</Button>
          </form>
        </div>
      )}
    </li>
  );
}

function NewCategory({ kind, run, onDone }: { kind: MoneyKind; run: Run; onDone: () => void }) {
  const [name, setName] = React.useState("");
  const [icon, setIcon] = React.useState<string>("wallet");
  const [color, setColor] = React.useState<string>("teal");
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        void run(() => api.post<MoneyMeta>("/money/categories", { kind, name: name.trim(), icon, color })).then((ok) => ok && onDone());
      }}
    >
      <div className="flex items-center gap-3">
        <CategoryBadge icon={icon} color={color} />
        <Field label={kind === "Expense" ? tr("New expense category") : tr("New income category")} htmlFor="new-money-cat" className="flex-1">
          <Input id="new-money-cat" autoFocus maxLength={40} placeholder={kind === "Expense" ? tr("e.g. Pets") : tr("e.g. Rent from flat")} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
      <div role="radiogroup" aria-label={tr("Icon")} className="flex flex-wrap gap-1.5">
        {MONEY_ICON_KEYS.map((k) => {
          const Icon = MONEY_ICONS[k];
          return (
            <button key={k} type="button" role="radio" aria-checked={icon === k} aria-label={tr(MONEY_ICON_LABELS[k])} onClick={() => setIcon(k)} className={cn("flex h-9 w-9 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", icon === k ? "border-primary bg-accent" : "hover:bg-muted")}>
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          );
        })}
      </div>
      <div role="radiogroup" aria-label={tr("Colour")} className="flex flex-wrap gap-2">
        {HABIT_COLOR_KEYS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={color === k} aria-label={tr(HABIT_COLORS[k].label)} onClick={() => setColor(k)} className={cn("h-8 w-8 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", HABIT_COLORS[k].swatch, color === k && "ring-2 ring-foreground ring-offset-2 ring-offset-background")} />
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={!name.trim()}>{tr("Add category")}</Button>
        <Button type="button" variant="outline" onClick={onDone}>{tr("Cancel")}</Button>
      </div>
    </form>
  );
}
