"use client";

import { TokenLinkStatus } from "./token-link-status";
import { tr } from "@/lib/i18n";

export function VerifyEmailStatus() {
  return (
    <TokenLinkStatus
      endpoint="/auth/verify-email"
      verifyingText={tr("Verifying your email…")}
      successTitle={tr("Email verified")}
      successDescription={tr("Thanks. Your email is confirmed and you can now recover your account if you forget your password.")}
      errorTitle={tr("Couldn’t verify your email")}
      errorHint={tr("If you’re signed in, you can ask for a new link from the banner at the top of the app.")}
    />
  );
}
