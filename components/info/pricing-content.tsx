"use client";

import Link from "next/link";
import { InfoPage } from "./info-page";
import { PRICES, REFUND_DAYS, TRIAL_DAYS } from "@/lib/site-info";
import { msgs, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

const ROWS = msgs(
  "Habits, to-dos, streaks, notes and reminders",
  "Water, sleep and mood tracking",
  "How your habits and mood go together",
  "Analytics for the last 7, 30 and 90 days",
  "Import, export and two-step sign-in",
);

export function PricingContent() {
  return (
    <InfoPage title={tr("Pricing")} intro={tr("Loop is free. Loop Plus adds a few extras.")} updated>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border bg-card p-6">
          <p className="text-lg font-semibold">{tr("Free")}</p>
          <p className="mt-1 font-display text-3xl font-semibold">₹0</p>
          <p className="text-sm text-muted-foreground">{tr("Forever")}</p>
        </div>
        <div className="rounded-3xl border-2 border-primary bg-card p-6">
          <p className="text-lg font-semibold">{tr("Loop Plus")}</p>
          <p className="mt-1 text-muted-foreground [&>span]:font-display [&>span]:font-semibold">{trx("<b>₹{price}</b> a month", { b: (s) => <span className="text-3xl text-foreground">{s}</span> }, { price: PRICES.month })}</p>
          <p className="text-sm text-muted-foreground">{tr("or ₹{year} a year (about ₹{month} a month)", { year: PRICES.year, month: Math.round(PRICES.year / 12) })}</p>
        </div>
      </div>
      <table className="mt-8 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b">
            <th className="py-2 pr-4 font-semibold">{tr("Feature")}</th>
            <th className="py-2 pr-4 font-semibold">{tr("Free")}</th>
            <th className="py-2 font-semibold">{tr("Plus")}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((name) => (
            <tr key={name} className="border-b">
              <td className="py-2 pr-4">{tr(name)}</td>
              <td className="py-2 pr-4">{tr("Yes")}</td>
              <td className="py-2">{tr("Yes")}</td>
            </tr>
          ))}
          <tr className="border-b">
            <td className="py-2 pr-4">{tr("A year of habit, sleep and mood analytics")}</td>
            <td className="py-2 pr-4">{tr("No")}</td>
            <td className="py-2">{tr("Yes")}</td>
          </tr>
          <tr className="border-b">
            <td className="py-2 pr-4">{tr("How your sleep and mood go together")}</td>
            <td className="py-2 pr-4">{tr("No")}</td>
            <td className="py-2">{tr("Yes")}</td>
          </tr>
          <tr className="border-b">
            <td className="py-2 pr-4">{tr("Fuller water calculator (heat, altitude, training, caffeine, food)")}</td>
            <td className="py-2 pr-4">{tr("No")}</td>
            <td className="py-2">{tr("Yes")}</td>
          </tr>
        </tbody>
      </table>
      <h2>{tr("How paying works")}</h2>
      <ul>
        <li>{tr("Every account gets a {days}-day Plus trial once. No card is needed, and nothing is charged when it ends.", { days: TRIAL_DAYS })}</li>
        <li>{tr("Plus is a subscription that renews every month or every year until you cancel. Pay with UPI Autopay or a debit or credit card, through Razorpay.")}</li>
        <li>{tr("Prices are in Indian rupees (INR). Razorpay emails you a receipt for each payment.")}</li>
        <li>{tr("Cancel anytime from Settings. Plus stays on until the end of the period you paid for.")}</li>
        <li>{trx("New to Plus? If it isn’t for you, ask within {days} days of your first payment for a full refund. See <a>cancellation and refunds</a>.", { a: (s) => <Link href="/refunds">{s}</Link> }, { days: REFUND_DAYS })}</li>
      </ul>
    </InfoPage>
  );
}
