"use client";

import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site-info";
import { InfoLinks } from "./info-links";
import { formatDay } from "@/lib/format";
import { currentLanguage, tr } from "@/lib/i18n";

/** A link in a policy to another Loop page. In the app, only the policies themselves stay links. */
export function PolicyLink({ href, inApp, children }: { href: "/terms" | "/privacy" | "/pricing" | "/refunds"; inApp: boolean; children: React.ReactNode }) {
  if (!inApp) return <Link href={href}>{children}</Link>;
  return href === "/terms" || href === "/privacy" ? <Link href={`${href}?view=app`}>{children}</Link> : children;
}

/** Layout for the public information pages (about, pricing, contact, policies). Readable signed in or out. */
export function InfoPage({ title, intro, updated, englishOnly, inApp, children }: { title: string; intro?: string; updated?: boolean; /** Not translated yet: says so to readers of another language. */ englishOnly?: boolean; /** Opened from the phone app: see lib/in-app.ts. */ inApp?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-5">
        {inApp ? (
          <Logo />
        ) : (
          <Link href="/" aria-label={tr("Loop home")} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo />
          </Link>
        )}
        <div className="flex items-center gap-3">
          {!inApp && <Link href="/login" className="text-sm font-semibold text-primary hover:underline dark:text-success">{tr("Log in")}</Link>}
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-12 pt-4">
        <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        {intro && <p className="mt-3 text-lg text-muted-foreground">{intro}</p>}
        {updated && <p className="mt-2 text-sm text-muted-foreground">{tr("Last updated {date}", { date: currentLanguage() === "en" ? SITE.updated : formatDay(SITE.updatedIso) })}</p>}
        {englishOnly && currentLanguage() !== "en" && <p className="mt-6 rounded-2xl border border-accent-border bg-accent px-4 py-3 text-accent-foreground">{tr("This page is in English for now.")}</p>}
        <div className="info-body mt-8" lang={englishOnly ? "en" : undefined}>{children}</div>
      </main>
      <footer className="border-t px-5 py-6">
        <LanguageSwitch className="mb-4" />
        {!inApp && <InfoLinks />}
        <p className="mt-3 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {SITE.operator ?? "Loop"}</p>
      </footer>
    </div>
  );
}

/** "email us at …" with whatever contact details are set. */
export function ContactLine({ inApp = false }: { inApp?: boolean }) {
  if (!SITE.email && inApp) return tr("our contact page");
  if (!SITE.email) return <Link href="/contact">{tr("our contact page")}</Link>;
  return <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
}
