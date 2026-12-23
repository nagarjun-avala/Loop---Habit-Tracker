"use client";

import { useSearchParams } from "next/navigation";
import { TokenLinkStatus } from "./token-link-status";

/** Where the stop links in emails land. `?list=weekly` is the weekly review's; without it, reminders'. */
export function UnsubscribeStatus() {
  if (useSearchParams().get("list") === "weekly") {
    return (
      <TokenLinkStatus
        endpoint="/auth/unsubscribe-weekly"
        verifyingText="Turning off weekly emails…"
        successTitle="You’re unsubscribed"
        successDescription="We won’t email you the weekly review any more. Reminders stay as they were, and you can still read every review in Loop."
        errorTitle="Couldn’t unsubscribe you"
        errorHint="You can also turn it off in Settings, in the Weekly review section."
      />
    );
  }
  return (
    <TokenLinkStatus
      endpoint="/auth/unsubscribe-reminders"
      verifyingText="Turning off reminders…"
      successTitle="You’re unsubscribed"
      successDescription="We won’t send you reminder emails any more. You can turn them back on any time in Settings."
      errorTitle="Couldn’t unsubscribe you"
      errorHint="You can also turn reminders off in Settings, in the Daily reminder section."
    />
  );
}
