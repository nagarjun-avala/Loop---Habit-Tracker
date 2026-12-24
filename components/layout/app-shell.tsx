"use client";

import { usePathname } from "next/navigation";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/skeletons/page-skeletons";
import { useHabits } from "@/lib/habits-context";
import { useSettings } from "@/lib/settings-context";
import { cn } from "@/lib/utils";
import { MobileNav } from "./mobile-nav";
import { NoticeBanner } from "./notice-banner";
import { OfflineBar } from "./offline-bar";
import { Sidebar } from "./sidebar";
import { TimezoneBanner } from "./timezone-banner";
import { VerifyEmailBanner } from "./verify-email-banner";
import { tr } from "@/lib/i18n";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status: habitsStatus, refresh } = useHabits();
  const { status: settingsStatus, reload } = useSettings();
  const pathname = usePathname();

  const failed = habitsStatus === "error" || settingsStatus === "error";
  const loading = !failed && (habitsStatus === "loading" || settingsStatus === "loading");
  const retry = () => (settingsStatus === "error" ? reload() : refresh());

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main aria-busy={loading} className="min-w-0 flex-1">
        <OfflineBar />
        {/* the sidebar sits flush with the screen's left edge; the page itself is centred and capped, so wide monitors don't stretch it */}
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pb-24 pt-6 md:px-10 md:py-9 md:pb-9">
          {failed ? (
            <EmptyState
              icon={CloudOff}
              title={tr("Can’t reach the server")}
              description={tr("Check that the Loop server is running and that NEXT_PUBLIC_API_URL points to it, then try again.")}
              action={<Button onClick={retry}>{tr("Try again")}</Button>}
            />
          ) : (
            <>
              {loading && <PageSkeleton pathname={pathname} />}
              {/* The page stays mounted while it's hidden, so its own requests start alongside ours instead of after.
                  "hidden" also keeps the empty state it shows for a moment away from screen readers. */}
              <div className={cn(loading ? "hidden" : "contents")}>
                <VerifyEmailBanner />
                <TimezoneBanner />
                {children}
              </div>
            </>
          )}
        </div>
      </main>
      <MobileNav />
      <NoticeBanner />
    </div>
  );
}
