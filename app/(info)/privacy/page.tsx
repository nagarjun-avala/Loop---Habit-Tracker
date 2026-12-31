import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, InfoPage, PolicyLink } from "@/components/info/info-page";
import { isInApp, type PolicyPageProps } from "@/lib/in-app";
import { SITE } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – Privacy policy" };

export default async function PrivacyPage(props: PolicyPageProps) {
  const inApp = await isInApp(props);
  return (
    <InfoPage title="Privacy policy" intro="What Loop keeps about you, why, and what you can do about it." updated englishOnly inApp={inApp}>
      <p>
        Loop is run by {SITE.operator ?? "its maker"} (“we”). We collect only what Loop needs to work, we don’t show ads, and we never sell
        your data.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li><strong>Account:</strong> your email address, name (if you give one), a scrambled form of your password (never the password itself), time zone, region and settings.</li>
        <li><strong>What you add:</strong> habits, check-ins, notes, skips and breaks, slips, to-dos, water and sleep entries, moods with their notes, the focus you write for a week, and which habits you share with whom. Moods are never shown to other people or put in emails.</li>
        <li><strong>Period tracking, only if you turn it on:</strong> the first and last days of your periods, and any flow, symptoms and notes you add. We use them only to show them to you and to estimate your next date. The flow, symptoms and notes are encrypted before they are stored. They are never shown to other people, put in emails or used for ads. Turning tracking off hides them; Settings → Period → Delete period data removes them.</li>
        <li><strong>Money, if you use it:</strong> the expenses and income you enter (amount, category, date, how it was paid and any note), repeating entries, budgets, savings goals and your currency. Loop doesn’t connect to your bank. Your money entries are never shown to other people or put in emails.</li>
        <li><strong>Body details for the water target:</strong> weight, height, birth year, sex and climate (and, for the fuller calculator, things like usual temperature and altitude), only if you turn water tracking on. They are used only to suggest a target and are shown nowhere else.</li>
        <li><strong>Sign-in:</strong> the browsers and phones you are signed in on (how the browser or phone app describes itself, and when it was last used), and, if you turn on two-step sign-in, an encrypted key for your authenticator app.</li>
        <li><strong>Loop Plus:</strong> your plan, its renewal date and Razorpay’s ids for your subscription. Razorpay handles the payment itself: we never receive your card number, UPI PIN or bank details.</li>
        <li><strong>Server logs:</strong> requests to our server (time, address requested, IP address, errors), kept for a short time by our hosting provider to keep Loop secure and fix problems.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To run Loop for you: show your habits, work out streaks and analytics, and send the reminder and weekly review emails you ask for.</li>
        <li>To keep accounts safe: sign-in, two-step codes, limits on repeated attempts.</li>
        <li>To take payments for Loop Plus and send account emails (verification, password resets and Plus notices).</li>
      </ul>
      <p>We use your data on the basis of your consent when you sign up, and you can withdraw it by deleting your account. Period tracking asks for its own consent when you turn it on, and you can withdraw that by deleting your period data in Settings.</p>

      <h2>Sharing a habit with a friend</h2>
      <p>
        Nothing in Loop is shared unless you choose to. If you share a habit, one friend you invite, or whose invite you accept, sees your
        name and, from the day sharing starts, whether you did that habit each day (done, missed, a day off or not yet) and the streak you
        build together. You see the same about them. Neither of you sees the other’s email address, notes, amounts, times, earlier history
        or anything else in Loop.
      </p>
      <ul>
        <li>Anyone holding an invite link can see your name and the habit’s name, icon, goal and how often it’s done. A link works once, for 7 days, and you can cancel it.</li>
        <li>Reminder emails may say that the other person has already done the habit, with their name.</li>
        <li>Either of you can stop at any time in Settings → Shared habits, and both stop seeing the other’s days straight away. Deleting the habit or your account also ends it.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        Loop sets one cookie to keep you signed in, and a short-lived one during two-step sign-in. Your theme choice is saved in your
        browser, as is an invite you were opening when you left to sign in (for a day). There are no advertising or tracking cookies.
      </p>

      <h2>The phone app</h2>
      <p>
        The Loop app keeps a copy of your habits and recent entries on your phone, so it works without a connection, along with your sign-in
        and the app’s own settings. Logging out removes the copy and the sign-in. The app schedules its reminders on the phone itself. If you
        turn on App lock, your phone checks your fingerprint, face or PIN and tells Loop only whether it matched. The app has no ads and no
        tracking.
      </p>

      <h2>Who else handles it</h2>
      <p>We use a few services to run Loop. Each gets only what it needs:</p>
      <ul>
        <li><strong>Vercel</strong> hosts the website and <strong>Render</strong> hosts our server.</li>
        <li><strong>MongoDB</strong> database hosting stores your account and what you add.</li>
        <li><strong>Resend</strong> sends our emails (your email address and the message).</li>
        <li><strong>Razorpay</strong> takes Loop Plus payments (your name, email and payment details you give them).</li>
      </ul>
      <p>
        Some of these services store data outside India. We share data with authorities only when the law requires it.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Your data stays until you delete it or your account. When you delete your account, everything in it is removed straight away.
        See <Link href="#delete-account">how to delete your account</Link>.
        Payment records are kept by Razorpay, and by us where tax law requires, for as long as that law requires.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li><strong>See and download:</strong> Settings → Your data → Export gives you everything as CSV or JSON.</li>
        <li><strong>Correct:</strong> change your details in Settings at any time.</li>
        <li><strong>Delete:</strong> remove any single entry where you added it, or <Link href="#delete-account">your whole account</Link>.</li>
        <li><strong>Emails:</strong> turn reminders off in Settings or with the link in any reminder email. The weekly review email is off unless you turn it on, and stops the same way.</li>
      </ul>

      <h2 id="delete-account" className="scroll-mt-6">Delete your Loop account</h2>
      <ul>
        <li><strong>On the website:</strong> log in, then Settings → Account → Delete account.</li>
        <li><strong>In the phone app:</strong> More → your name → Delete account.</li>
        <li><strong>If you can’t log in:</strong> write to <ContactLine inApp={inApp} /> from the email address of your account and ask us to delete it.</li>
      </ul>
      <p>
        This removes your account and everything in it: habits, history, notes, to-dos, water, sleep, moods, period data, money and settings. It can’t be
        undone, so export your data first if you want a copy. If you have Loop Plus, deleting your account also stops it, so you aren’t charged again.
      </p>

      <h2>Security</h2>
      <p>
        Connections are encrypted (HTTPS), passwords are stored with a slow one-way hash, and two-step sign-in is available. No system is
        perfectly secure; if we learn of a breach that affects you, we will tell you and the authorities as the law requires.
      </p>

      <h2>Children</h2>
      <p>Loop is meant for people 18 and older, or younger people using it with a parent or guardian’s permission.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we will email you before it applies.</p>

      <h2>Contact and grievances</h2>
      <p>
        For anything about your data, or to raise a grievance, write to <ContactLine inApp={inApp} />. We acknowledge within 2 working days and resolve
        within 30 days. See also our <PolicyLink href="/terms" inApp={inApp}>terms</PolicyLink>.
      </p>
    </InfoPage>
  );
}
