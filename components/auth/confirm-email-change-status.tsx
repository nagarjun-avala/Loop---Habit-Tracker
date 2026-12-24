"use client";

import { TokenLinkStatus } from "./token-link-status";
import { tr } from "@/lib/i18n";

export function ConfirmEmailChangeStatus() {
  return (
    <TokenLinkStatus
      endpoint="/auth/confirm-email-change"
      verifyingText={tr("Confirming your new email…")}
      successTitle={tr("Email changed")}
      successDescription={tr("Your new email is confirmed. Use it the next time you log in.")}
      errorTitle={tr("Couldn’t change your email")}
      errorHint={tr("You can start again from Settings, in the Account section.")}
    />
  );
}
