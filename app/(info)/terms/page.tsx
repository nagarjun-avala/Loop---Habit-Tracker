import type { Metadata } from "next";
import { ContactLine, InfoPage, PolicyLink } from "@/components/info/info-page";
import { isInApp, type PolicyPageProps } from "@/lib/in-app";
import { SITE } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – Terms and conditions" };

export default async function TermsPage(props: PolicyPageProps) {
  const inApp = await isInApp(props);
  const who = SITE.operator ?? "the maker of Loop";
  return (
    <InfoPage title="Terms and conditions" updated englishOnly inApp={inApp}>
      <p>
        These terms are an agreement between you and {who} (“we”, “us”) for using Loop, the habit tracker at this website (the “service”).
        By creating an account or using Loop you agree to them. If you don’t agree, please don’t use Loop.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You need to be 18 or older, or have a parent or guardian’s permission, to use Loop.</li>
        <li>Give a real email address and keep your password safe. You are responsible for what happens in your account.</li>
        <li>One person per account. Tell us straight away if you think someone else has used yours.</li>
      </ul>

      <h2>Your data</h2>
      <p>
        What you put into Loop stays yours. You can export it or delete your account at any time from Settings. How we handle it is set out
        in our <PolicyLink href="/privacy" inApp={inApp}>privacy policy</PolicyLink>.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don’t misuse Loop: no attempts to break or overload it, get into other people’s accounts, send spam through it, or use it for
        anything unlawful. We may suspend or close accounts that do, after telling you where we reasonably can.
      </p>

      <h2>Loop Plus</h2>
      <ul>
        <li>Loop is free. Loop Plus is an optional paid subscription, with the features and prices on our <PolicyLink href="/pricing" inApp={inApp}>pricing page</PolicyLink>.</li>
        <li>Payments are taken by Razorpay. By paying you also accept Razorpay’s terms. We never see or store your card or UPI details.</li>
        <li>Plus renews automatically every month or year until you cancel. You can cancel anytime from Settings; it stays on until the end of the period you paid for.</li>
        <li>Refunds follow our <PolicyLink href="/refunds" inApp={inApp}>cancellation and refund policy</PolicyLink>.</li>
        <li>If we change the price, we will email you at least 30 days before it applies to your next renewal, so you can cancel first.</li>
      </ul>

      <h2>Health information</h2>
      <p>
        Water targets, sleep goals and other suggestions in Loop are general guidance, not medical advice. If you have a health condition,
        are pregnant, or have been told to limit fluids, follow your doctor’s advice.
      </p>

      <h2>Availability and changes</h2>
      <p>
        We work to keep Loop running and your data safe, but the service is provided “as is” and may sometimes be unavailable. We may
        change or remove features. If we stop offering Loop, we will give you at least 30 days’ notice to export your data, and refund
        any unused part of a Plus subscription.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability to you is limited to
        the amount you paid us in the 12 months before the claim. Nothing in these terms limits rights you have under Indian consumer law.
      </p>

      <h2>Ending</h2>
      <p>You can stop using Loop and delete your account at any time. These terms end when your account is deleted.</p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. For important changes we will email you before they apply. The date at the top shows the latest
        version.
      </p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of India. Disputes will be handled by the courts of India.</p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <ContactLine inApp={inApp} />.
      </p>
    </InfoPage>
  );
}
