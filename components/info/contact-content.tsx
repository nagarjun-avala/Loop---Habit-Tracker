"use client";

import { InfoPage } from "./info-page";
import { SITE } from "@/lib/site-info";
import { tr } from "@/lib/i18n";

export function ContactContent() {
  const rows: [string, React.ReactNode][] = [];
  if (SITE.operator) rows.push([tr("Run by"), SITE.operator]);
  if (SITE.email) rows.push([tr("Email"), <a key="e" href={`mailto:${SITE.email}`}>{SITE.email}</a>]);
  if (SITE.phone) rows.push([tr("Phone"), <a key="p" href={`tel:${SITE.phone.replace(/\s+/g, "")}`}>{SITE.phone}</a>]);
  if (SITE.address) rows.push([tr("Address"), SITE.address]);
  return (
    <InfoPage title={tr("Contact us")} intro={tr("Questions about your account, a payment, or an idea for Loop? We usually reply within two working days.")}>
      {rows.length ? (
        <dl className="grid gap-x-8 gap-y-3 rounded-3xl border bg-card p-6 sm:grid-cols-[8rem_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-semibold">{k}</dt>
              <dd className="text-muted-foreground [&_a]:text-primary dark:[&_a]:text-success">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{tr("Contact details are being added. Please check back soon.")}</p>
      )}
      <h2>{tr("Payments and refunds")}</h2>
      <p>
        {tr("For a payment question, include the email address you use for Loop and the payment id from Razorpay’s receipt (it starts with “pay_”). Never send card or UPI PINs: we will never ask for them.")}
      </p>
      <h2>{tr("Grievances")}</h2>
      <p>
        {tr("If you have a complaint about how your data is handled, write to the address above with “Grievance” in the subject. We will acknowledge it within 2 working days and resolve it within 30 days.")}
      </p>
    </InfoPage>
  );
}
