"use client";

import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useHabits } from "@/lib/habits-context";
import { useSettings } from "@/lib/settings-context";
import { cn } from "@/lib/utils";
import { MobileNav } from "./mobile-nav";
import { NoticeBanner } from "./notice-banner";
import { Sidebar } from "./sidebar";
import { TimezoneBanner } from "./timezone-banner";
import { VerifyEmailBanner } from "./verify-email-banner";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status: habitsStatus, refresh } = useHabits();
  const { status: settingsStatus, reload } = useSettings();

  const failed = habitsStatus === "error" || settingsStatus === "error";
  const loading = !failed && (habitsStatus === "loading" || settingsStatus === "loading");
  const retry = () => (settingsStatus === "error" ? reload() : refresh());

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main
        aria-busy={loading}
        className={cn(
          "min-w-0 flex-1 transition-opacity duration-150",
          // "invisible" (visibility: hidden) also removes it from screen readers, unlike opacity alone, so the placeholder
          // empty state that exists for a moment while data loads is never announced
          loading && "invisible opacity-0"
        )}
      >
        {/* the sidebar sits flush with the screen's left edge; the page itself is centred and capped, so wide monitors don't stretch it */}
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pb-24 pt-6 md:px-10 md:py-9 md:pb-9">
          {failed ? (
            <EmptyState
              icon={CloudOff}
              title="Can’t reach the server"
              description="Check that the Loop server is running and that NEXT_PUBLIC_API_URL points to it, then try again."
              action={<Button onClick={retry}>Try again</Button>}
            />
          ) : (
            <>
              <VerifyEmailBanner />
              <TimezoneBanner />
              {children}
            </>
          )}
        </div>
      </main>
      <MobileNav />
      <NoticeBanner />
    </div>
  );
}
