"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { payForPlus, PaymentCancelled, PLUS_FEATURES, type Billing, type Period } from "@/lib/billing";
import { formatInstantDay, formatNumber } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
export { PlusTag } from "@/components/ui/plus-tag";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
const rupees = (n: number) => `₹${formatNumber(n)}`;
const per = (p: Period) => (p === "year" ? "a year" : "a month");


function Features() {
  return (
    <ul className="mt-4 space-y-2 text-sm">
      {PLUS_FEATURES.map((f) => (
        <li key={f} className="flex gap-2.5">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-success" aria-hidden />
          {f}
        </li>
      ))}
    </ul>
  );
}

function Summary({ title, badge, detail }: { title: string; badge?: React.ReactNode; detail: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-muted/60 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary dark:text-success" aria-hidden>
        <Sparkles className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-[17px] font-semibold">{title}{badge}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

/** Settings → Your plan: Free, the trial, or Loop Plus, with Get Plus / Switch / Cancel. */
export function PlanSetting() {
  const { refreshUser } = useAuth();
  const [billing, setBilling] = React.useState<Billing>();
  const [failed, setFailed] = React.useState(false);
  const [dialog, setDialog] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setBilling(await api.get<Billing>("/billing"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  React.useEffect(() => void load(), [load]);
  // "See plans" links land on /settings#plan, but the page fills in after the browser looked for the anchor
  const loaded = !!billing;
  React.useEffect(() => {
    if (loaded && window.location.hash === "#plan") document.getElementById("plan")?.scrollIntoView({ block: "start" });
  }, [loaded]);

  const changed = (b: Billing) => {
    setBilling(b);
    void refreshUser(); // features that check the plan read it from the user
  };

  const act = async (path: string, body: unknown = {}) => {
    setBusy(true);
    try {
      changed(await api.post<Billing>(path, body));
    } catch (e) {
      notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!billing) return <p className="text-sm text-muted-foreground">{failed ? "Couldn’t load your plan. Refresh to try again." : "Checking…"}</p>;

  const sub = billing.subscription;
  const other: Period | null = sub ? (sub.period === "year" ? "month" : "year") : null;
  let summary: React.ReactNode;
  if (sub) {
    const label = sub.period === "year" ? "Yearly" : "Monthly";
    const detail = sub.endsAt
      ? `${label} · ends ${formatInstantDay(sub.endsAt)}. You won’t be charged again.`
      : `${label} · ${rupees(billing.prices[sub.period])} ${per(sub.period)} · renews ${sub.renewsAt ? formatInstantDay(sub.renewsAt) : "soon"}${
          sub.nextPeriod ? ` · ${sub.nextPeriod === "year" ? "yearly" : "monthly"} from then` : ""
        }`;
    summary = <Summary title="Loop Plus" badge={sub.status === "pending" ? <span className="rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">Payment retrying</span> : undefined} detail={detail} />;
  } else if (billing.everyone) {
    summary = <Summary title="Loop Plus" badge={<span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Free for now</span>} detail="Everyone has Plus for now. Nothing to pay." />;
  } else if (billing.gifted) {
    summary = <Summary title="Loop Plus" detail="Plus is on for your account, with nothing to pay." />;
  } else if (billing.trial) {
    summary = (
      <Summary
        title="Loop Plus trial"
        badge={<span className="rounded-md bg-[#FBF1DC] px-2 py-0.5 text-xs font-semibold text-[#8A6416] dark:bg-[#3A2E14] dark:text-[#E9C77A]">{billing.trial.daysLeft === 1 ? "1 day left" : `${billing.trial.daysLeft} days left`}</span>}
        detail={`Ends ${formatInstantDay(billing.trial.endsAt)}. Nothing is charged; you move to Free after.`}
      />
    );
  } else {
    summary = <Summary title="Free" detail={`Everything you use today stays free. Plus is ${rupees(billing.prices.month)} a month or ${rupees(billing.prices.year)} a year.`} />;
  }

  const canBuy = !sub && !billing.everyone && !billing.gifted;
  return (
    <div>
      {summary}
      {canBuy && <Features />}
      <div className="mt-5 flex flex-wrap gap-3">
        {canBuy &&
          (billing.available ? (
            <Button onClick={() => setDialog(true)}>{billing.trial ? "Keep Plus" : "Get Plus"}</Button>
          ) : (
            <p className="text-sm text-muted-foreground">Paying for Plus isn’t open yet.</p>
          ))}
        {sub && !sub.endsAt && other && (
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={busy}>{sub.nextPeriod ? `Stay ${sub.period === "year" ? "yearly" : "monthly"}` : `Switch to ${other === "year" ? "yearly" : "monthly"}`}</Button>}
            title={sub.nextPeriod ? "Keep your current billing?" : `Switch to ${other === "year" ? "yearly" : "monthly"}?`}
            description={
              sub.nextPeriod
                ? "The switch you asked for is called off. Nothing else changes."
                : `From your next renewal you’ll pay ${rupees(billing.prices[other])} ${per(other)}. Nothing changes before then.`
            }
            confirmLabel={sub.nextPeriod ? "Keep it" : "Switch"}
            onConfirm={() => act("/billing/switch", { period: sub.nextPeriod ? sub.period : other })}
          />
        )}
        {sub && !sub.endsAt && (
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={busy}>Cancel Plus</Button>}
            title="Cancel Loop Plus?"
            description={`Plus stays on until ${sub.renewsAt ? formatInstantDay(sub.renewsAt) : "the end of this period"}, then your account moves to Free. Nothing is deleted.`}
            confirmLabel="Cancel Plus"
            cancelLabel="Keep Plus"
            destructive
            onConfirm={() => act("/billing/cancel")}
          />
        )}
      </div>
      {sub && <p className="mt-4 text-sm text-muted-foreground">Receipts are emailed by Razorpay after each payment.</p>}
      <GetPlusDialog open={dialog} onOpenChange={setDialog} prices={billing.prices} onPaid={changed} />
    </div>
  );
}

function Option({ period, selected, onSelect, price, note, save }: { period: Period; selected: boolean; onSelect: () => void; price: number; note: string; save?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3.5 rounded-2xl border-[1.5px] px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-primary bg-accent/50" : "border-border hover:bg-muted/50",
      )}
    >
      <span className={cn("h-5 w-5 shrink-0 rounded-full", selected ? "border-[6px] border-primary" : "border-2 border-muted-foreground/50")} aria-hidden />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          {period === "year" ? "Yearly" : "Monthly"}
          {save && <span className="rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{save}</span>}
        </span>
        <span className="block text-sm text-muted-foreground">{note}</span>
      </span>
      <span className="ml-auto text-right">
        <span className="block text-lg font-semibold">{rupees(price)}</span>
        <span className="block text-xs text-muted-foreground">per {period}</span>
      </span>
    </button>
  );
}

/** Pick yearly or monthly, then pay in Razorpay's own window. */
function GetPlusDialog({ open, onOpenChange, prices, onPaid }: { open: boolean; onOpenChange: (o: boolean) => void; prices: Billing["prices"]; onPaid: (b: Billing) => void }) {
  const [period, setPeriod] = React.useState<Period>("year");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  React.useEffect(() => {
    if (open) setError(undefined);
  }, [open]);

  const save = Math.round((1 - prices.year / (prices.month * 12)) * 100);
  const pay = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const b = await payForPlus(period);
      onPaid(b);
      onOpenChange(false);
    } catch (e) {
      if (!(e instanceof PaymentCancelled)) setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Get Loop Plus</DialogTitle>
          <DialogDescription>Pay with UPI Autopay or a card. Cancel anytime from Settings.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Billing period" className="space-y-3">
          <Option period="year" selected={period === "year"} onSelect={() => setPeriod("year")} price={prices.year} note={`About ${rupees(Math.round(prices.year / 12))} a month`} save={save > 0 ? `Save ${save}%` : undefined} />
          <Option period="month" selected={period === "month"} onSelect={() => setPeriod("month")} price={prices.month} note="Billed every month" />
        </div>
        <div className="border-t pt-4">
          <p className="text-sm font-semibold">Plus adds</p>
          <Features />
        </div>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <Button className="w-full" disabled={busy} onClick={() => void pay()}>
          {busy ? "Waiting for payment…" : `Continue to payment · ${rupees(prices[period])}`}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          You’ll confirm the payment with Razorpay. Plus starts as soon as it goes through. By continuing you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">terms</Link> and{" "}
          <Link href="/refunds" className="underline underline-offset-2 hover:text-foreground">refund policy</Link>.
        </p>
      </DialogContent>
    </Dialog>
  );
}
