// Who runs Loop and how to reach them, shown on the Contact, Terms, Privacy and Refund pages. Set on the host (Vercel → Settings →
// Environment Variables) and rebuild, so personal details stay out of the code. A missing value leaves its line out.
import { msg } from "@/lib/i18n";

const clean = (v: string | undefined) => v?.trim() || null;

export const SITE = {
  /** The person or business that runs Loop and takes the payments (the name on your Razorpay account). */
  operator: clean(process.env.NEXT_PUBLIC_OPERATOR_NAME),
  email: clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  phone: clean(process.env.NEXT_PUBLIC_CONTACT_PHONE),
  /** Postal address, one line, e.g. "12 MG Road, Bengaluru, Karnataka 560001, India". */
  address: clean(process.env.NEXT_PUBLIC_CONTACT_ADDRESS),
  /** When the policies last changed (shown on each page). */
  updated: "26 December 2026",
  updatedIso: "2026-12-26",
};

export const PRICES = { month: 99, year: 799 } as const;
export const TRIAL_DAYS = 14;
export const REFUND_DAYS = 7;

export const INFO_PAGES = [
  { href: "/about", label: msg("About") },
  { href: "/pricing", label: msg("Pricing") },
  { href: "/contact", label: msg("Contact") },
  { href: "/terms", label: msg("Terms") },
  { href: "/privacy", label: msg("Privacy") },
  { href: "/refunds", label: msg("Cancellation and refunds") },
] as const;
