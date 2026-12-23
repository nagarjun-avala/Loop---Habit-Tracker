"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { api } from "@/lib/api";
import { formatDayMonth } from "@/lib/format";
import { amountText, bumpMoney, currencySymbol, formatMoney, parseAmount } from "@/lib/money";
import type { Goal, GoalView, SavingsMove } from "@/lib/savings";
import { AmountBox } from "./parts";

const WAYS = ["Add", "Take out"] as const;
type Way = (typeof WAYS)[number];

export interface MoveTarget {
  goal: Goal;
  way: Way;
  /** Change this one; left out, add a new one. */
  move?: SavingsMove;
}

interface MoveDialogProps {
  target: MoveTarget | null;
  onClose: () => void;
  today: string;
  currency: string;
  /** This month's free-to-spend figure, when the account logs money. */
  free?: number | null;
  onSaved?: (view: GoalView) => void;
  onDeleted?: (move: SavingsMove) => void;
}

/** Put money into a goal or take some out, or change one that's there. */
export function MoveDialog({ target, onClose, ...props }: MoveDialogProps) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">{target && <MoveForm key={target.move?.id ?? target.goal.id} target={target} onClose={onClose} {...props} />}</DialogContent>
    </Dialog>
  );
}

function MoveForm({ target, onClose, today, currency, free, onSaved, onDeleted }: Omit<MoveDialogProps, "target"> & { target: MoveTarget }) {
  const { goal, move } = target;
  const [way, setWay] = React.useState<Way>(move ? (move.amount < 0 ? "Take out" : "Add") : target.way);
  const [amount, setAmount] = React.useState(move ? amountText(Math.abs(move.amount)) : "");
  const [date, setDate] = React.useState(move?.date ?? today);
  const [note, setNote] = React.useState(move?.note ?? "");
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);

  const minor = parseAmount(amount);
  const out = way === "Take out";
  const before = goal.status.saved - (move?.amount ?? 0);
  const after = minor === null ? null : before + (out ? -minor : minor);
  const money = (n: number) => formatMoney(n, currency);

  // round amounts that suit the goal, plus everything that's missing (or everything in it)
  const all = out ? before : goal.target - before;
  const picks = [100_000, 500_000, 1_000_000].filter((n) => n < all);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (minor === null) return setError("Enter an amount above 0, with at most 2 decimals.");
    if (after! < 0) return setError(before > 0 ? `There’s ${money(before)} in this goal.` : "There’s nothing in this goal yet.");
    if (!date) return setError("Pick a date.");
    setBusy(true);
    setError(undefined);
    const body = { amount: out ? -minor : minor, date, note: note.trim() || null };
    try {
      const view = move ? await api.patch<GoalView>(`/money/goals/moves/${move.id}`, body) : await api.post<GoalView>(`/money/goals/${goal.id}/moves`, body);
      bumpMoney();
      onSaved?.(view);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save that. Try again.");
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const deleted = await api.del<SavingsMove>(`/money/goals/moves/${move!.id}`);
      bumpMoney();
      onDeleted?.(deleted);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t delete that. Try again.");
      setBusy(false);
    }
  };

  const title = move ? "Change amount" : out ? `Take out of ${goal.name}` : `Add to ${goal.name}`;
  const inMonth = date.slice(0, 7) === today.slice(0, 7);
  // changing an old amount moves this month's figure only by the difference
  const nowFree = free != null && minor !== null && inMonth && !move ? free - (out ? -minor : minor) : null;

  return (
    <form onSubmit={save} noValidate>
      <DialogHeader>
        <DialogTitle className="break-words">{title}</DialogTitle>
        <DialogDescription>{money(goal.status.saved)} of {money(goal.target)} saved</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <SegmentedControl<Way> label="Add or take out" value={way} options={WAYS} onChange={(w) => (setWay(w), setError(undefined))} />
        <Field label="Amount" htmlFor="move-amount">
          <AmountBox id="move-amount" autoFocus={!move} symbol={currencySymbol(currency)} value={amount} onChange={(v) => (setAmount(v), setError(undefined))} />
        </Field>
        {!move && all > 0 && (
          <div className="-mt-1 flex flex-wrap gap-2">
            {[...picks, all].map((n, i) => (
              <button key={n} type="button" onClick={() => (setAmount(amountText(n)), setError(undefined))} className="min-h-9 rounded-full border px-3.5 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {i === picks.length ? (out ? `All of it, ${money(n)}` : `The rest, ${money(n)}`) : money(n)}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <Field label="Date" htmlFor="move-date">
            <Input id="move-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note (optional)" htmlFor="move-note">
            <Input id="move-note" maxLength={200} placeholder={out ? "e.g. Train tickets" : "e.g. Bonus"} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {after !== null && after >= 0 && (
          <p className="rounded-xl bg-accent px-3.5 py-3 text-sm" aria-live="polite">
            Saved {out ? "drops" : "goes"} to <b>{money(after)} ({Math.min(100, Math.floor((after * 100) / goal.target))}%)</b>.
            {after >= goal.target && !out && " That’s your target."}
            {nowFree !== null && (nowFree >= 0 ? <> You’ll have <b>{money(nowFree)}</b> free to spend this month.</> : <> That’s <b>{money(-nowFree)}</b> more than you have left this month.</>)}
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
      <DialogFooter>
        {move && (
          <Button type="button" variant="ghost" disabled={busy} className="text-red-700 hover:bg-red-50 sm:mr-auto dark:text-red-300 dark:hover:bg-red-950/50" onClick={() => void remove()} aria-label={`Delete the amount from ${formatDayMonth(move.date)}`}>Delete</Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : move ? "Save changes" : out ? "Take out" : minor ? `Add ${money(minor)}` : "Add"}</Button>
      </DialogFooter>
    </form>
  );
}
