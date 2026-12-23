import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, InfoPage } from "@/components/info/info-page";
import { PRICES, REFUND_DAYS, TRIAL_DAYS } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – Cancellation and refunds" };

export default function RefundsPage() {
  return (
    <InfoPage title="Cancellation and refunds" intro="For Loop Plus, the optional paid plan. Using Loop for free never costs anything." updated englishOnly>
      <h2>Free trial</h2>
      <p>Every account gets {TRIAL_DAYS} days of Plus once, with no card needed. When the trial ends nothing is charged and your account moves to Free.</p>

      <h2>Cancelling</h2>
      <ul>
        <li>Cancel anytime in Settings → Your plan → Cancel Plus. No email or call needed.</li>
        <li>You won’t be charged again. Plus stays on until the end of the month or year you already paid for, then your account moves to Free.</li>
        <li>Nothing you added to Loop is deleted when Plus ends.</li>
        <li>You can also stop a UPI Autopay mandate from your UPI app; Loop treats that like a cancel at the end of the period.</li>
      </ul>

      <h2>Refunds</h2>
      <ul>
        <li>
          <strong>First payment:</strong> if Plus isn’t for you, ask within {REFUND_DAYS} days of your first Plus payment and we will refund it
          in full (₹{PRICES.month} monthly or ₹{PRICES.year} yearly) and end Plus.
        </li>
        <li><strong>Renewals:</strong> we don’t refund part of a month or year after it has started. Cancel before the renewal date to avoid the next charge.</li>
        <li><strong>Charged by mistake</strong> (for example, charged twice, or after you cancelled): we refund the wrong charge in full.</li>
        <li>If we stop offering Plus, we refund the unused part of your current period.</li>
      </ul>

      <h2>How refunds are paid</h2>
      <p>
        Refunds go back to the same card, bank account or UPI ID you paid with, through Razorpay. We start them within 2 working days of
        approving, and they usually reach you within 5 to 7 working days, depending on your bank.
      </p>

      <h2>Asking for a refund</h2>
      <p>
        Write to <ContactLine /> from the email address on your Loop account, with the payment id from Razorpay’s receipt (it starts with
        “pay_”). See also our <Link href="/terms">terms</Link> and <Link href="/pricing">pricing</Link>.
      </p>

      <h2>Shipping</h2>
      <p>Loop is an online service. Nothing physical is shipped: Plus is turned on in your account as soon as the payment goes through.</p>
    </InfoPage>
  );
}
