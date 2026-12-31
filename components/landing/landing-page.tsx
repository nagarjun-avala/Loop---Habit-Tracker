"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CalendarCheck, CheckSquare, Download, Droplet, KeyRound, Languages, Moon, Users, Wallet } from "lucide-react";
import { InfoLinks } from "@/components/info/info-links";
import { LanguageSwitch } from "@/components/language-switch";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { msg, tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";
import { useInstallState } from "@/lib/install";
import { cn } from "@/lib/utils";
import { HabitKinds } from "./habit-kinds";
import { MoodExample } from "./mood-example";
import { TodayDemo } from "./today-demo";

const ALSO = [
  { Icon: CheckSquare, name: msg("To-dos"), text: msg("One-off jobs and repeating ones, next to your habits.") },
  { Icon: Droplet, name: msg("Water"), text: msg("A daily goal worked out for you, logged a glass at a time.") },
  { Icon: Moon, name: msg("Sleep"), text: msg("Bedtimes, naps and how close you get to your goal.") },
  { Icon: Wallet, name: msg("Money"), text: msg("Spending, income, budgets and savings goals.") },
  { Icon: CalendarCheck, name: msg("Weekly review"), text: msg("What went well last week, and one focus for the next.") },
  { Icon: Users, name: msg("Shared habits"), text: msg("Keep one streak together with a friend.") },
];

const YOURS = [
  { Icon: Ban, text: msg("No ads. Your data is never sold.") },
  { Icon: Download, text: msg("Export everything as CSV or JSON, whenever you like.") },
  { Icon: KeyRound, text: msg("Two-step sign-in, if you want it.") },
  { Icon: Languages, text: msg("In English, हिन्दी and తెలుగు.") },
];

const WRAP = "mx-auto w-full max-w-[1120px] px-5 md:px-8";
const HEADING = "text-balance text-[32px] font-semibold leading-tight sm:text-[40px]";

/** The page for signed-out visitors: what Loop is, with parts of it to try. Served at "/" (middleware.ts). */
export function LandingPage({ monthlyPrice }: { monthlyPrice: number }) {
  const { status } = useAuth();
  const router = useRouter();
  const installed = useInstallState() === "installed";

  React.useEffect(() => {
    // Signed in just now, and the browser still had this page saved for "/": load it again, which gives them Today.
    if (status === "authenticated") window.location.replace("/");
    // Someone who opens the installed app knows what Loop is.
    else if (installed) router.replace("/login");
  }, [status, installed, router]);

  if (status === "authenticated" || installed) return <LoadingScreen />;

  return (
    // in the installed app's window, stay blank until the effect above has moved on
    <div className="overflow-x-clip [@media(display-mode:standalone)]:invisible">
      <header className={cn(WRAP, "flex items-center justify-between gap-3 py-5")}>
        <Logo />
        <div className="flex items-center gap-2 md:gap-3">
          <Link href="/pricing" className="hidden rounded px-2 text-[15px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:block">{tr("Pricing")}</Link>
          <ThemeToggle />
          <Button asChild variant="outline"><Link href="/login">{tr("Log in")}</Link></Button>
        </div>
      </header>

      <main>
        <div className={cn(WRAP, "relative grid items-center gap-12 pb-20 pt-8 md:grid-cols-[1.05fr_1fr] md:pb-28 md:pt-16")}>
          <div className="min-w-0">
            <h1 className="text-balance text-[38px] font-semibold leading-[1.08] sm:text-[50px] lg:text-[58px]">{tr("Build the habits you keep meaning to.")}</h1>
            <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-muted-foreground">{tr("Loop is a calm place for the things you want to do every day, and the ones you want to stop. Miss a day, take a break, carry on.")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild className="min-h-12 px-6 text-base"><Link href="/register">{tr("Start for free")}</Link></Button>
              <span className="text-[15px] text-muted-foreground">{tr("Free to use. No card needed.")}</span>
            </div>
          </div>
          <div className="relative min-w-0">
            {/* the line of the logo, large, running behind the card */}
            <svg viewBox="180 90 640 800" aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[600px] w-[660px] text-accent-border md:-right-40 md:-top-40 md:h-[820px]">
              <path d="M286 700C470 650 666 440 656 288C648 160 512 160 466 330C410 540 404 826 550 826C630 826 692 772 732 694" fill="none" stroke="currentColor" strokeWidth="46" strokeLinecap="round" opacity=".75" />
            </svg>
            <TodayDemo />
          </div>
        </div>

        <section className={cn(WRAP, "relative pb-20 md:pb-28")}>
          <h2 className={HEADING}>{tr("Not every habit is a tick box")}</h2>
          <HabitKinds />
        </section>

        <section className="border-y bg-sidebar py-20 md:py-24">
          <div className={cn(WRAP, "grid items-center gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-14")}>
            <div>
              <h2 className={HEADING}>{tr("See what your good days have in common")}</h2>
              <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-muted-foreground">{tr("Log how you feel and Loop puts it beside your habits. If your mood is higher on days you exercise, you’ll see it. If there’s no clear link, it says so.")}</p>
            </div>
            <MoodExample />
          </div>
        </section>

        <section className={cn(WRAP, "py-20 md:py-28")}>
          <h2 className={HEADING}>{tr("The rest of your day fits too")}</h2>
          <p className="mt-3 text-lg text-muted-foreground">{tr("Use one, or all of them.")}</p>
          <dl className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {ALSO.map(({ Icon, name, text }) => (
              <div key={name}>
                <dt className="flex items-center gap-2.5 text-lg font-semibold"><Icon className="h-5 w-5 shrink-0 text-success" aria-hidden />{tr(name)}</dt>
                <dd className="mt-1.5 max-w-[36ch] text-muted-foreground">{tr(text)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className={cn(WRAP, "grid gap-10 py-16 md:grid-cols-[1fr_1.3fr] md:py-20")}>
            <h2 className={HEADING}>{tr("Your days stay yours")}</h2>
            <ul className="grid gap-5 sm:grid-cols-2">
              {YOURS.map(({ Icon, text }) => (
                <li key={text} className="flex gap-3 text-[17px]"><Icon className="mt-1 h-5 w-5 shrink-0 text-[#9FD3B4]" aria-hidden />{tr(text)}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className={cn(WRAP, "grid gap-10 py-20 md:grid-cols-[1fr_1.3fr] md:py-28")}>
          <div>
            <h2 className={HEADING}>{tr("Free, and it stays useful")}</h2>
            <p className="mt-3 max-w-[36ch] text-lg text-muted-foreground">{tr("Everything above is in the free plan.")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col rounded-3xl border-2 border-primary bg-card p-6">
              <h3 className="font-semibold">{tr("Free")}</h3>
              <p className="mt-1 font-display text-4xl font-semibold">₹0</p>
              <p className="mb-6 mt-3 flex-1 text-muted-foreground">{tr("Habits, to-dos, tracking, reminders and 90 days of analytics.")}</p>
              <Button asChild className="whitespace-normal py-2 text-center"><Link href="/register">{tr("Start for free")}</Link></Button>
            </div>
            <div className="flex flex-col rounded-3xl border bg-card p-6">
              <h3 className="font-semibold">{tr("Loop Plus")}</h3>
              <p className="mt-1 text-muted-foreground">{trx("<b>₹{price}</b> a month", { b: (s) => <span className="font-display text-4xl font-semibold text-foreground">{s}</span> }, { price: monthlyPrice })}</p>
              <p className="mb-6 mt-3 flex-1 text-muted-foreground">{tr("Adds a year of analytics, sleep and mood together, and a fuller water calculator.")}</p>
              <Button asChild variant="outline" className="whitespace-normal py-2 text-center"><Link href="/pricing">{tr("See pricing")}</Link></Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-sidebar">
        <div className={cn(WRAP, "flex flex-col items-center gap-5 py-10")}>
          <Logo />
          <LanguageSwitch />
          <InfoLinks />
        </div>
      </footer>
    </div>
  );
}
