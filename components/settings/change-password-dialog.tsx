"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { tr } from "@/lib/i18n";

export function ChangePasswordDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [submitting, setSubmitting] = React.useState(false);

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setError(undefined);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return setError(tr("Enter your current password."));
    if (next.length < 8) return setError(tr("Use at least 8 characters for the new password."));
    if (next !== confirm) return setError(tr("The new passwords don’t match."));
    setSubmitting(true);
    setError(undefined);
    try {
      await api.post("/me/password", { currentPassword: current, newPassword: next });
      setOpen(false);
      notify(tr("Password updated. Your other devices were signed out."));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{tr("Change password")}</DialogTitle>
            <DialogDescription>{tr("You’ll stay signed in here. Other devices are signed out.")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field label={tr("Current password")} htmlFor="current-password">
              <Input id="current-password" type="password" autoComplete="current-password" autoFocus value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <Field label={tr("New password")} htmlFor="new-password">
              <Input id="new-password" type="password" autoComplete="new-password" maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />
            </Field>
            <Field label={tr("Confirm new password")} htmlFor="confirm-password">
              <Input id="confirm-password" type="password" autoComplete="new-password" maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="outline">{tr("Cancel")}</Button></DialogClose>
            <Button type="submit" disabled={submitting}>{submitting ? tr("Saving…") : tr("Update password")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
