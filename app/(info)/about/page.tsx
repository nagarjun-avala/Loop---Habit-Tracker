import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/info/info-page";
import { SITE } from "@/lib/site-info";

export const metadata: Metadata = { title: "Loop – About" };

export default function AboutPage() {
  return (
    <InfoPage title="About Loop" intro="A calm habit tracker for the things you want to do every day, and the ones you want to stop.">
      <p>
        Loop helps you build habits one day at a time. Tick off what you did today, keep streaks going, take a break without losing them,
        and see how each habit is going over weeks and months. It also keeps simple tasks, tracks water, sleep and mood, and can email you a
        reminder at the time you choose.
      </p>
      <h2>What you can do</h2>
      <ul>
        <li>Daily, weekly and custom habits, with count goals, notes and per-habit reminders</li>
        <li>Habits to break: every day counts clean until you log a slip</li>
        <li>Tasks with repeats, water and sleep tracking</li>
        <li>A mood log that shows which habits go with your better days</li>
        <li>Analytics for habits, mood, sleep and water</li>
        <li>Import from other apps, export everything as CSV or JSON, two-step sign-in</li>
      </ul>
      <h2>Who makes it</h2>
      <p>
        Loop is made and run {SITE.operator ? <>by <strong>{SITE.operator}</strong></> : "independently"} in India. It is free to use;
        <Link href="/pricing"> Loop Plus</Link> adds a few extras for a small fee and keeps the app running. There are no ads, and your
        data is never sold.
      </p>
      <p>
        Questions or ideas? <Link href="/contact">Get in touch</Link>.
      </p>
    </InfoPage>
  );
}
