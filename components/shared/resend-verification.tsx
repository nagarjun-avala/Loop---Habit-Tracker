"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { tr } from "@/lib/i18n";

/** "Resend email" for someone who has to verify first. Notices by itself when the link was opened in another tab. */
export function ResendVerification() {
  const { refreshUser } = useAuth();
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void refreshUser();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refreshUser]);

  const resend = async () => {
    setSending(true);
    setMessage("");
    try {
      await api.post("/me/resend-verification", {});
      setMessage(tr("Sent. Check your inbox."));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : tr("Couldn’t send the email. Try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" className="w-full" disabled={sending} onClick={() => void resend()}>{sending ? tr("Sending…") : tr("Resend email")}</Button>
      <p role="status" className="text-center text-sm font-semibold empty:hidden">{message}</p>
    </div>
  );
}
