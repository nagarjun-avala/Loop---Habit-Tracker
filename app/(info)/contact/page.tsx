import type { Metadata } from "next";
import { InfoPage } from "@/components/info/info-page";
import { SITE } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – Contact" };

export default function ContactPage() {
  const rows: [string, React.ReactNode][] = [];
  if (SITE.operator) rows.push(["Run by", SITE.operator]);
  if (SITE.email) rows.push(["Email", <a key="e" href={`mailto:${SITE.email}`}>{SITE.email}</a>]);
  if (SITE.phone) rows.push(["Phone", <a key="p" href={`tel:${SITE.phone.replace(/\s+/g, "")}`}>{SITE.phone}</a>]);
  if (SITE.address) rows.push(["Address", SITE.address]);
  return (
    <InfoPage title="Contact us" intro="Questions about your account, a payment, or an idea for Loop? We usually reply within two working days.">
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
        <p>Contact details are being added. Please check back soon.</p>
      )}
      <h2>Payments and refunds</h2>
      <p>
        For a payment question, include the email address you use for Loop and the payment id from Razorpay’s receipt (it starts with
        “pay_”). Never send card or UPI PINs: we will never ask for them.
      </p>
      <h2>Grievances</h2>
      <p>
        If you have a complaint about how your data is handled, write to the address above with “Grievance” in the subject. We will
        acknowledge it within 2 working days and resolve it within 30 days.
      </p>
    </InfoPage>
  );
}
