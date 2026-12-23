"use client";

import * as React from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { trx } from "@/lib/i18n-rich";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [submitting, setSubmitting] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string>();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError(tr("Enter your email."));
    setSubmitting(true);
    setError(undefined);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <Card className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-success">
          <MailCheck className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold">{tr("Check your email")}</h1>
        <p className="text-sm text-muted-foreground">
          {trx("If there’s an account for <b>{email}</b>, we’ve sent a link to reset your password. It works for 1 hour.", { b: (s) => <span className="font-semibold text-foreground">{s}</span> }, { email: sentTo })}
        </p>
        <p className="text-sm text-muted-foreground">{tr("Nothing after a few minutes? Check your spam folder.")}</p>
        <Link href="/login" className="mt-2 text-sm font-semibold text-success underline-offset-4 hover:underline">{tr("Back to log in")}</Link>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold">{tr("Forgot your password?")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{tr("Enter your email and we’ll send you a link to choose a new one.")}</p>
      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
        <Field label={tr("Email")} htmlFor="email" error={error}>
          <Input id="email" type="email" autoComplete="email" autoFocus value={email} aria-invalid={!!error} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Button type="submit" disabled={submitting}>{submitting ? tr("Sending…") : tr("Send reset link")}</Button>
      </form>
      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="font-semibold text-success underline-offset-4 hover:underline">{tr("Back to log in")}</Link>
      </p>
    </Card>
  );
}
