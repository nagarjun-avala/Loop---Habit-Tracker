"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LinkIcon, Loader2, MailCheck } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { afterSignIn } from "@/lib/pending-invite";
import { tr } from "@/lib/i18n";

interface TokenLinkStatusProps {
  /** API path that consumes the token, e.g. "/auth/verify-email" */
  endpoint: string;
  verifyingText: string;
  successTitle: string;
  successDescription: string;
  errorTitle: string;
  /** Extra hint shown under the error message */
  errorHint?: string;
}

type State = "working" | "success" | "error";

/** Landing page for a one-time link from an email: sends the token to the API once and shows the outcome. */
export function TokenLinkStatus({ endpoint, verifyingText, successTitle, successDescription, errorTitle, errorHint }: TokenLinkStatusProps) {
  const token = useSearchParams().get("token");
  const { refreshUser, status } = useAuth();
  const [state, setState] = React.useState<State>(token ? "working" : "error");
  const [message, setMessage] = React.useState<string>();
  const { ready } = useLanguage();
  const started = React.useRef(false);
  // someone who was joining a friend's habit goes back to that invite (only this browser knows, so it's read when it's shown)
  const next = state === "success" ? afterSignIn() : "/";

  React.useEffect(() => {
    // The link works once, so make sure React's dev-mode double effect can't use it up twice, and wait for the language: the page
    // is drawn again when that comes in.
    if (!ready || !token || started.current) return;
    started.current = true;
    api
      .post(endpoint, { token })
      .then(() => setState("success"))
      .catch((err: Error) => {
        setMessage(err.message);
        setState("error");
      });
  }, [ready, token, endpoint]);

  // if you're signed in here, pick up the change (verified flag, new email)
  React.useEffect(() => {
    if (state === "success" && status === "authenticated") void refreshUser();
  }, [state, status, refreshUser]);

  if (state === "working") {
    return (
      <Card className="flex w-full max-w-sm flex-col items-center gap-3 py-12 text-center" aria-busy="true">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">{verifyingText}</p>
      </Card>
    );
  }

  return (
    <div className="w-full max-w-sm">
      {state === "success" ? (
        <EmptyState
          icon={MailCheck}
          title={successTitle}
          description={successDescription}
          action={<Button asChild><Link href={next}>{next === "/" ? tr("Continue to Loop") : tr("Back to your invite")}</Link></Button>}
        />
      ) : (
        <EmptyState
          icon={LinkIcon}
          title={errorTitle}
          description={[message ?? tr("This link is invalid or has expired."), errorHint].filter(Boolean).join(" ")}
          action={<Button asChild><Link href="/">{tr("Go to Loop")}</Link></Button>}
        />
      )}
    </div>
  );
}
