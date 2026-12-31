"use client";

import Link from "next/link";
import { InfoPage } from "./info-page";
import { SITE } from "@/lib/site-info";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

export function AboutContent() {
  return (
    <InfoPage title={tr("About Loop")} intro={tr("A calm habit tracker for the things you want to do every day, and the ones you want to stop.")}>
      <p>
        {tr("Loop helps you build habits one day at a time. Tick off what you did today, keep streaks going, take a break without losing them, and see how each habit is going over weeks and months. It also keeps simple to-dos, tracks water, sleep and mood, and can email you a reminder at the time you choose.")}
      </p>
      <h2>{tr("What you can do")}</h2>
      <ul>
        <li>{tr("Daily, weekly and custom habits, with count goals, notes and per-habit reminders")}</li>
        <li>{tr("Habits to break: every day counts clean until you log a slip")}</li>
        <li>{tr("To-dos with repeats, water and sleep tracking")}</li>
        <li>{tr("A mood log that shows which habits go with your better days")}</li>
        <li>{tr("Private period tracking, off until you turn it on")}</li>
        <li>{tr("Analytics for habits, mood, sleep and water")}</li>
        <li>{tr("Import from other apps, export everything as CSV or JSON, two-step sign-in")}</li>
      </ul>
      <h2>{tr("Who makes it")}</h2>
      <p>
        {SITE.operator ? trx("Loop is made and run by <b>{name}</b> in India.", { b: (s) => <strong>{s}</strong> }, { name: SITE.operator }) : tr("Loop is made and run independently in India.")}{" "}
        {trx("It is free to use; <a>Loop Plus</a> adds a few extras for a small fee and keeps the app running. There are no ads, and your data is never sold.", { a: (s) => <Link href="/pricing">{s}</Link> })}
      </p>
      <p>
        {trx("Questions or ideas? <a>Get in touch</a>.", { a: (s) => <Link href="/contact">{s}</Link> })}
      </p>
    </InfoPage>
  );
}
