"use client";

import { api } from "./api";
import { msgs, tr } from "@/lib/i18n";

export type Period = "month" | "year";

/** GET /billing: what the Your plan card shows. */
export interface Billing {
  plan: "Free" | "Plus";
  /** Everyone has Plus for now and no one is charged. */
  everyone: boolean;
  /** Payments are set up on the server. */
  available: boolean;
  prices: Record<Period, number>;
  trial: { endsAt: string; daysLeft: number } | null;
  trialUsed: boolean;
  subscription: { period: Period; nextPeriod: Period | null; status: string; renewsAt: string | null; endsAt: string | null; cancelAtEnd: boolean } | null;
  gifted: boolean;
}

interface Started {
  subscriptionId: string;
  keyId: string;
  period: Period;
  amount: number;
  prefill: { name: string; email: string };
}

interface CheckoutSuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckout {
  open(): void;
  on(event: "payment.failed", fn: (r: { error?: { description?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
  }
}

const CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

/** Razorpay's own checkout script, loaded only when someone pays. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = CHECKOUT_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error(tr("Couldn’t open the payment window. Check your connection and try again.")));
    };
    document.body.appendChild(s);
  });
  return loading;
}

export class PaymentCancelled extends Error {}

/**
 * Starts a subscription on the server, opens Razorpay Checkout for it, and confirms the payment with the server once Razorpay says
 * it went through. Resolves with the new plan state. Card and UPI details stay inside Razorpay's window.
 */
export async function payForPlus(period: Period): Promise<Billing> {
  const [started] = await Promise.all([api.post<Started>("/billing/subscribe", { period }), loadCheckout()]);
  if (!window.Razorpay) throw new Error(tr("Couldn’t open the payment window. Try again."));
  const paid = await new Promise<CheckoutSuccess>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: started.keyId,
      subscription_id: started.subscriptionId,
      name: "Loop",
      description: started.period === "year" ? tr("Loop Plus, yearly") : tr("Loop Plus, monthly"),
      prefill: started.prefill,
      theme: { color: "#2F6B4F" },
      handler: resolve,
      modal: { ondismiss: () => reject(new PaymentCancelled(tr("Payment cancelled"))) },
    });
    checkout.on("payment.failed", (r) => reject(new Error(r.error?.description || tr("The payment didn’t go through. Nothing was charged."))));
    checkout.open();
  });
  return api.post<Billing>("/billing/confirm", {
    paymentId: paid.razorpay_payment_id,
    subscriptionId: paid.razorpay_subscription_id,
    signature: paid.razorpay_signature,
  });
}

export const PLUS_FEATURES = msgs("A year of habit and sleep analytics", "Fuller water calculator (heat, altitude, training, caffeine, food)");
