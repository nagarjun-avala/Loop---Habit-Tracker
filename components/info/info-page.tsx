import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site-info";
import { InfoLinks } from "./info-links";

/** Layout for the public information pages (about, pricing, contact, policies). Readable signed in or out. */
export function InfoPage({ title, intro, updated, children }: { title: string; intro?: string; updated?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-5">
        <Link href="/" aria-label="Loop home" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm font-semibold text-primary hover:underline dark:text-success">Log in</Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-12 pt-4">
        <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        {intro && <p className="mt-3 text-lg text-muted-foreground">{intro}</p>}
        {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated {SITE.updated}</p>}
        <div className="info-body mt-8">{children}</div>
      </main>
      <footer className="border-t px-5 py-6">
        <InfoLinks />
        <p className="mt-3 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {SITE.operator ?? "Loop"}</p>
      </footer>
    </div>
  );
}

/** "email us at …" with whatever contact details are set. */
export function ContactLine() {
  if (!SITE.email) return <Link href="/contact">our contact page</Link>;
  return <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
}
