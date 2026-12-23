import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info/info-page";
import { PRICES, REFUND_DAYS, TRIAL_DAYS } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – Pricing" };

const ROWS = [
  "Habits, tasks, streaks, notes and reminders",
  "Water, sleep and mood tracking",
  "How your habits and mood go together",
  "Analytics for the last 7, 30 and 90 days",
  "Import, export and two-step sign-in",
];

export default function PricingPage() {
  return (
    <InfoPage title="Pricing" intro="Loop is free. Loop Plus adds a few extras." updated>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border bg-card p-6">
          <p className="text-lg font-semibold">Free</p>
          <p className="mt-1 font-display text-3xl font-semibold">₹0</p>
          <p className="text-sm text-muted-foreground">Forever</p>
        </div>
        <div className="rounded-3xl border-2 border-primary bg-card p-6">
          <p className="text-lg font-semibold">Loop Plus</p>
          <p className="mt-1 font-display text-3xl font-semibold">₹{PRICES.month}<span className="text-base font-normal text-muted-foreground"> a month</span></p>
          <p className="text-sm text-muted-foreground">or ₹{PRICES.year} a year (about ₹{Math.round(PRICES.year / 12)} a month)</p>
        </div>
      </div>
      <table className="mt-8 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b">
            <th className="py-2 pr-4 font-semibold">Feature</th>
            <th className="py-2 pr-4 font-semibold">Free</th>
            <th className="py-2 font-semibold">Plus</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((name) => (
            <tr key={name} className="border-b">
              <td className="py-2 pr-4">{name}</td>
              <td className="py-2 pr-4">Yes</td>
              <td className="py-2">Yes</td>
            </tr>
          ))}
          <tr className="border-b">
            <td className="py-2 pr-4">A year of habit, sleep and mood analytics</td>
            <td className="py-2 pr-4">No</td>
            <td className="py-2">Yes</td>
          </tr>
          <tr className="border-b">
            <td className="py-2 pr-4">How your sleep and mood go together</td>
            <td className="py-2 pr-4">No</td>
            <td className="py-2">Yes</td>
          </tr>
          <tr className="border-b">
            <td className="py-2 pr-4">Fuller water calculator (heat, altitude, training, caffeine, food)</td>
            <td className="py-2 pr-4">No</td>
            <td className="py-2">Yes</td>
          </tr>
        </tbody>
      </table>
      <h2>How paying works</h2>
      <ul>
        <li>Every account gets a {TRIAL_DAYS}-day Plus trial once. No card is needed, and nothing is charged when it ends.</li>
        <li>Plus is a subscription that renews every month or every year until you cancel. Pay with UPI Autopay or a debit or credit card, through Razorpay.</li>
        <li>Prices are in Indian rupees (INR). Razorpay emails you a receipt for each payment.</li>
        <li>Cancel anytime from Settings. Plus stays on until the end of the period you paid for.</li>
        <li>New to Plus? If it isn’t for you, ask within {REFUND_DAYS} days of your first payment for a full refund. See <Link href="/refunds">cancellation and refunds</Link>.</li>
      </ul>
    </InfoPage>
  );
}
