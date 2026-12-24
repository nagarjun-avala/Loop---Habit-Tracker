"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { useAuth } from "@/lib/auth-context";
import { afterSignIn } from "@/lib/pending-invite";
import { tr } from "@/lib/i18n";

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-screen max-w-md items-center justify-center px-5">{children}</div>;
}

/** Only renders its children for signed-in users; everyone else goes to /login. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, retry } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  if (status === "authenticated") return <>{children}</>;
  if (status === "error") {
    return (
      <Centered>
        <EmptyState
          icon={CloudOff}
          title={tr("Can’t reach the server")}
          description={tr("Check that the Loop server is running and that NEXT_PUBLIC_API_URL points to it, then try again.")}
          action={<Button onClick={() => void retry()}>{tr("Try again")}</Button>}
        />
      </Centered>
    );
  }
  return <LoadingScreen />;
}

/** The sign-in card's shape, held while we check whether you're already signed in. */
function AuthFormSkeleton() {
  return (
    <Card className="w-full max-w-sm" aria-busy="true">
      <span className="sr-only" role="status">{tr("Loading…")}</span>
      <Skeleton className="h-8 w-44" />
      <div className="mt-5 flex flex-col gap-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </Card>
  );
}

/** The reverse: login and register pages bounce signed-in users to the app, or to the invite they came from. */
export function GuestGate({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (status === "authenticated") router.replace(afterSignIn());
  }, [status, router]);

  if (status === "loading" || status === "authenticated") return <AuthFormSkeleton />;
  return <>{children}</>;
}
