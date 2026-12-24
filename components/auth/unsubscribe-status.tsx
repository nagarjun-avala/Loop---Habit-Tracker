"use client";

import { useSearchParams } from "next/navigation";
import { TokenLinkStatus } from "./token-link-status";
import { tr } from "@/lib/i18n";

/** Where the stop links in emails land. `?list=weekly` is the weekly review's; without it, reminders'. */
export function UnsubscribeStatus() {
  if (useSearchParams().get("list") === "weekly") {
    return (
      <TokenLinkStatus
        endpoint="/auth/unsubscribe-weekly"
        verifyingText={tr("Turning off weekly emails…")}
        successTitle={tr("You’re unsubscribed")}
        successDescription={tr("We won’t email you the weekly review any more. Reminders stay as they were, and you can still read every review in Loop.")}
        errorTitle={tr("Couldn’t unsubscribe you")}
        errorHint={tr("You can also turn it off in Settings, in the Weekly review section.")}
      />
    );
  }
  return (
    <TokenLinkStatus
      endpoint="/auth/unsubscribe-reminders"
      verifyingText={tr("Turning off reminders…")}
      successTitle={tr("You’re unsubscribed")}
      successDescription={tr("We won’t send you reminder emails any more. You can turn them back on any time in Settings.")}
      errorTitle={tr("Couldn’t unsubscribe you")}
      errorHint={tr("You can also turn reminders off in Settings, in the Daily reminder section.")}
    />
  );
}
