"use client";

import * as React from "react";
import { ChevronDown, Plus } from "lucide-react";
import { RepeatFields, ruleForUnit } from "@/components/repeat/repeat-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatShortDate } from "@/lib/format";
import {
  amountText, bumpMoney, currencySymbol, PAID_WITH, PAID_WITH_LABEL, parseAmount, reloadMoneyMeta, setMoneyMeta, useMoneyMeta,
  type Category, type MoneyEntry, type MoneyKind, type MoneyMeta, type MoneyRepeat, type PaidWith,
} from "@/lib/money";
import { presetLabel, presetRule, type RepeatEnds, type RepeatPreset, type RepeatRule } from "@/lib/repeat";
import { cn } from "@/lib/utils";
import { CategoryBadge } from "./category-badge";
import { msgs, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

const PRESETS: RepeatPreset[] = ["daily", "weekly", "monthly", "yearly", "custom"];
const ENDS = msgs("Never", "On a date", "After N times");
type EndsLabel = (typeof ENDS)[number];
const endsLabel = (e: RepeatEnds): EndsLabel => (e.type === "on" ? "On a date" : e.type === "after" ? "After N times" : "Never");
const SHOWN = 7;
const MAX_NOTE = 200;
const selectClass = "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The subcategory last used in each category, so the next entry there starts on it. */
const LAST_SUB = "loop.money.lastSub";
const lastSubs = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(LAST_SUB) ?? "{}");
  } catch {
    return {};
  }
};
const rememberSub = (category: string, sub: string | null) => {
  try {
    const all = lastSubs();
    if (sub) all[category] = sub;
    else delete all[category];
    localStorage.setItem(LAST_SUB, JSON.stringify(all));
  } catch {
    /* private mode: nothing to remember */
  }
};

export type EntryDialogTarget =
  | { mode: "new"; kind: MoneyKind }
  | { mode: "entry"; entry: MoneyEntry }
  | { mode: "repeat"; repeat: MoneyRepeat };

interface EntryDialogProps {
  target: EntryDialogTarget | null;
  onClose: () => void;
  today: string;
  /** After a save or delete: what changed, so the caller can offer Undo for a delete. */
  onDone?: (what: { deleted?: MoneyEntry }) => void;
}

/** Add an expense or income (optionally repeating), change one, or change a repeating entry. */
export function EntryDialog({ target, onClose, today, onDone }: EntryDialogProps) {
  const { meta } = useMoneyMeta();
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        {target && meta && <EntryForm key={target.mode === "new" ? `new-${target.kind}` : target.mode === "entry" ? target.entry.id : target.repeat.id} target={target} meta={meta} today={today} onClose={onClose} onDone={onDone} />}
        {target && !meta && <p className="py-8 text-center text-sm text-muted-foreground" role="status">{tr("Loading…")}</p>}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({ target, meta, today, onClose, onDone }: { target: EntryDialogTarget; meta: MoneyMeta; today: string; onClose: () => void; onDone?: EntryDialogProps["onDone"] }) {
  const weekStartsOn = useAuth().user?.weekStartsOn ?? 1;
  const source = target.mode === "entry" ? target.entry : target.mode === "repeat" ? target.repeat : null;
  const [kind, setKind] = React.useState<MoneyKind>(target.mode === "new" ? target.kind : source!.kind);
  const visible = (k: MoneyKind) => meta.categories.filter((c) => c.kind === k && (!c.hidden || c.key === source?.category));
  const firstOf = (k: MoneyKind) => visible(k)[0]?.key ?? (k === "Expense" ? "other" : "other-in");
  const [category, setCategory] = React.useState(source?.category ?? firstOf(kind));
  const [subcategory, setSubcategory] = React.useState<string | null>(() => (source ? source.subcategory : (lastSubs()[firstOf(kind)] ?? null)));
  const [amount, setAmount] = React.useState(source ? amountText(source.amount) : "");
  const [date, setDate] = React.useState(target.mode === "entry" ? target.entry.date : today);
  const [paidWith, setPaidWith] = React.useState<PaidWith | "">(source?.paidWith ?? "");
  const [note, setNote] = React.useState(source?.note ?? "");
  const [repeats, setRepeats] = React.useState(target.mode === "repeat");
  const startOf = target.mode === "repeat" ? (target.repeat.repeat?.rule.start ?? today) : today;
  const [start, setStart] = React.useState(startOf);
  const [preset, setPreset] = React.useState<RepeatPreset>(target.mode === "repeat" ? "custom" : "monthly");
  const [rule, setRule] = React.useState<RepeatRule>(target.mode === "repeat" && target.repeat.repeat ? target.repeat.repeat.rule : ruleForUnit("month", 1, startOf));
  const [ends, setEnds] = React.useState<RepeatEnds>(target.mode === "repeat" && target.repeat.repeat ? target.repeat.repeat.ends : { type: "never" });
  const [countText, setCountText] = React.useState(String(ends.type === "after" ? ends.count : 12));
  const [showAll, setShowAll] = React.useState(false);
  const [newSub, setNewSub] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const cats = visible(kind);
  const selected = meta.categories.find((c) => c.key === category);
  const shownCats = showAll || cats.length <= SHOWN + 1 ? cats : cats.slice(0, SHOWN);
  // the chosen one always shows, even past the first seven
  if (!shownCats.some((c) => c.key === category) && selected) shownCats.push(selected);
  const subs = (selected?.subcategories ?? []).filter((s) => !s.hidden || s.key === subcategory);
  const symbol = currencySymbol(meta.currency);

  const pickKind = (k: MoneyKind) => {
    if (k === kind) return;
    setKind(k);
    const first = firstOf(k);
    setCategory(first);
    setSubcategory(lastSubs()[first] ?? null);
  };
  const pickCategory = (c: Category) => {
    setCategory(c.key);
    const last = lastSubs()[c.key];
    setSubcategory(last && c.subcategories.some((s) => s.key === last && !s.hidden) ? last : null);
    setNewSub(null);
  };

  const addSub = async () => {
    const name = newSub?.trim();
    if (!name) return setNewSub(null);
    setBusy(true);
    try {
      const next = await api.post<MoneyMeta>("/money/categories", { kind, name, parent: category });
      setMoneyMeta(next);
      const made = next.categories.find((c) => c.key === category)?.subcategories.find((s) => s.name.toLowerCase() === name.toLowerCase());
      if (made) setSubcategory(made.key);
      setNewSub(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t add that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const minor = parseAmount(amount);
    if (minor === null) return setError(tr("Enter an amount above 0, with at most 2 decimals."));
    const fields = { kind, amount: minor, category, subcategory, paidWith: kind === "Expense" && paidWith ? paidWith : null, note: note.trim() || null };
    let repeat: { rule: RepeatRule; ends: RepeatEnds } | null = null;
    if (repeats) {
      if (!start) return setError(tr("Pick the first date."));
      let end = ends;
      if (end.type === "after") {
        const n = Number(countText);
        if (!(Number.isInteger(n) && n >= 1 && n <= 999)) return setError(tr("Enter how many times, from 1 to 999."));
        end = { type: "after", count: n };
      }
      if (end.type === "on" && (!end.date || end.date < start)) return setError(tr("Pick an end date on or after the first one."));
      repeat = { rule: preset === "custom" ? { ...rule, start } : presetRule(preset as Exclude<RepeatPreset, "none" | "custom">, start), ends: preset === "custom" ? end : { type: "never" } };
    } else if (!date) return setError(tr("Pick a date."));
    setBusy(true);
    setError(undefined);
    try {
      if (target.mode === "repeat") await api.patch(`/money/repeats/${target.repeat.id}`, { ...fields, repeat });
      else if (target.mode === "entry") await api.patch(`/money/entries/${target.entry.id}`, { ...fields, date });
      else if (repeat) await api.post("/money/repeats", { ...fields, repeat });
      else await api.post("/money/entries", { ...fields, date });
      rememberSub(category, subcategory);
      if (repeat || target.mode === "repeat") await reloadMoneyMeta().catch(() => {});
      bumpMoney();
      onDone?.({});
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t save that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      if (target.mode === "entry") {
        const deleted = await api.del<MoneyEntry>(`/money/entries/${target.entry.id}`);
        bumpMoney();
        onDone?.({ deleted });
      } else if (target.mode === "repeat") {
        await api.del(`/money/repeats/${target.repeat.id}`);
        await reloadMoneyMeta().catch(() => {});
        bumpMoney();
        onDone?.({});
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t delete that. Try again."));
      setBusy(false);
    }
  };

  const expense = kind === "Expense";
  const addLabel = expense ? tr("Add expense") : tr("Add income");
  const title =
    target.mode === "repeat" ? (expense ? tr("Repeating expense") : tr("Repeating income"))
    : target.mode === "entry" ? (expense ? tr("Edit expense") : tr("Edit income"))
    : addLabel;
  const description =
    target.mode === "repeat" ? tr("Changes apply to entries from now on. Ones already added stay as they are.")
    : target.mode === "entry" && target.entry.repeatId ? tr("Added by a repeating entry. Changing it here changes only this one.")
    : kind === "Expense" ? tr("Money you spent.") : tr("Money you earned or got back.");

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <SegmentedControl<MoneyKind> label={tr("Type")} value={kind} options={msgs("Expense", "Income")} onChange={pickKind} />

        <Field label={tr("Amount")} htmlFor="money-amount">
          <div className="flex h-16 items-center gap-2 rounded-2xl border-2 border-primary px-4 focus-within:ring-2 focus-within:ring-ring">
            <span className="font-display text-2xl text-muted-foreground" aria-hidden>{symbol}</span>
            <input
              id="money-amount"
              autoFocus={target.mode === "new"}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => (setAmount(e.target.value), setError(undefined))}
              className="w-full min-w-0 bg-transparent font-display text-[32px] font-bold outline-none placeholder:text-muted-foreground/50"
            />
          </div>
        </Field>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold" id="money-cat-label">{tr("Category")}</span>
          <div role="radiogroup" aria-labelledby="money-cat-label" className="grid grid-cols-4 gap-2">
            {shownCats.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={category === c.key}
                onClick={() => pickCategory(c)}
                className={cn(
                  "flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center text-xs leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  category === c.key ? "border-2 border-primary bg-accent font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"
                )}
              >
                <CategoryBadge icon={c.icon} color={c.color} size="sm" />
                <span className="line-clamp-2">{c.name}</span>
              </button>
            ))}
            {cats.length > SHOWN + 1 && (
              <button type="button" onClick={() => setShowAll((s) => !s)} aria-expanded={showAll} className="flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border text-xs text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <ChevronDown className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")} aria-hidden />
                {showAll ? tr("Fewer") : tr("{n} more", { n: cats.length - SHOWN })}
              </button>
            )}
          </div>
        </div>

        {selected && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold" id="money-sub-label">{trx("Subcategory <o>(optional)</o>", { o: (s) => <span className="font-normal text-muted-foreground">{s}</span> })}</span>
            <div role="radiogroup" aria-labelledby="money-sub-label" className="flex flex-wrap gap-2">
              {subs.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={subcategory === s.key}
                  onClick={() => setSubcategory(subcategory === s.key ? null : s.key)}
                  className={cn("min-h-9 rounded-full border px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", subcategory === s.key ? "border-primary bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
                >
                  {s.name}
                </button>
              ))}
              {newSub === null ? (
                <button type="button" onClick={() => setNewSub("")} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed px-3.5 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Plus className="h-3.5 w-3.5" aria-hidden /> {tr("New")}
                </button>
              ) : (
                <span className="flex items-center gap-2">
                  <Input
                    aria-label={tr("New subcategory in {name}", { name: selected.name })}
                    autoFocus
                    maxLength={40}
                    value={newSub}
                    placeholder={tr("e.g. Chai stall")}
                    className="h-9 w-40"
                    onChange={(e) => setNewSub(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addSub();
                      }
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setNewSub(null);
                      }
                    }}
                  />
                  <Button type="button" variant="outline" className="min-h-9 px-3 text-sm" disabled={busy} onClick={() => void addSub()}>{tr("Add")}</Button>
                </span>
              )}
            </div>
          </div>
        )}

        <div className={cn("grid gap-3", kind === "Expense" ? "grid-cols-2" : "grid-cols-1")}>
          {!repeats && (
            <Field label={tr("Date")} htmlFor="money-date">
              <Input id="money-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          )}
          {kind === "Expense" && (
            <Field label={tr("Paid with")} htmlFor="money-paid">
              <select id="money-paid" value={paidWith} onChange={(e) => setPaidWith(e.target.value as PaidWith | "")} className={selectClass}>
                <option value="">{tr("Not set")}</option>
                {PAID_WITH.map((p) => <option key={p} value={p}>{tr(PAID_WITH_LABEL[p])}</option>)}
              </select>
            </Field>
          )}
        </div>

        <Field label={tr("Note (optional)")} htmlFor="money-note">
          <Input id="money-note" maxLength={MAX_NOTE} placeholder={kind === "Expense" ? tr("e.g. Lunch with Ravi") : tr("e.g. December salary")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        {target.mode !== "entry" && (
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">{tr("Repeat")}</p>
              <p className="text-sm text-muted-foreground">{repeats ? tr("Loop adds it for you on each of these days.") : tr("Add this again on a schedule, like rent or salary.")}</p>
            </div>
            {target.mode === "new" && <Switch label={tr("Repeat")} checked={repeats} onCheckedChange={setRepeats} />}
          </div>
        )}

        {repeats && (
          <div className="flex flex-col gap-4 rounded-2xl border p-4" role="group" aria-label={tr("Repeat")}>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("First date")} htmlFor="money-start">
                <Input id="money-start" type="date" value={start} onChange={(e) => (setStart(e.target.value), e.target.value && setRule((r) => ({ ...r, start: e.target.value })))} />
              </Field>
              <Field label={tr("How often")} htmlFor="money-preset">
                <select id="money-preset" value={preset} onChange={(e) => setPreset(e.target.value as RepeatPreset)} className={selectClass}>
                  {PRESETS.map((p) => <option key={p} value={p}>{presetLabel(p, start || null)}</option>)}
                </select>
              </Field>
            </div>
            {preset === "custom" && (
              <>
                <RepeatFields idPrefix="money-repeat" value={{ ...rule, start: start || today }} onChange={setRule} weekStartsOn={weekStartsOn} from={today} />
                <Field label={tr("Ends")}>
                  <SegmentedControl
                    label={tr("Ends")}
                    value={endsLabel(ends)}
                    options={ENDS}
                    onChange={(l) => setEnds(l === "Never" ? { type: "never" } : l === "On a date" ? { type: "on", date: ends.type === "on" ? ends.date : "" } : { type: "after", count: Number(countText) || 12 })}
                  />
                </Field>
                {ends.type === "on" && (
                  <Field label={tr("Last date")} htmlFor="money-ends-on">
                    <Input id="money-ends-on" type="date" min={start} value={ends.date} onChange={(e) => setEnds({ type: "on", date: e.target.value })} />
                  </Field>
                )}
                {ends.type === "after" && (
                  <Field label={tr("Times")} htmlFor="money-ends-after">
                    <Input id="money-ends-after" type="number" inputMode="numeric" min={1} max={999} value={countText} onChange={(e) => setCountText(e.target.value)} />
                  </Field>
                )}
              </>
            )}
            {start && start <= today && target.mode === "new" && <p className="text-sm text-muted-foreground">{tr("Starts {start}: entries up to today are added straight away.", { start: formatShortDate(start) })}</p>}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>

      <DialogFooter>
        {target.mode !== "new" && (
          <Button type="button" variant="ghost" disabled={busy} className="text-red-700 hover:bg-red-50 sm:mr-auto dark:text-red-300 dark:hover:bg-red-950/50" onClick={() => void remove()}>
            {target.mode === "repeat" ? tr("Stop repeating") : tr("Delete")}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>{tr("Cancel")}</Button>
        <Button type="submit" disabled={busy}>{busy ? tr("Saving…") : target.mode === "new" ? addLabel : tr("Save changes")}</Button>
      </DialogFooter>
    </form>
  );
}
