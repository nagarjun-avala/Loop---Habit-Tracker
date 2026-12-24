"use client";

import * as React from "react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { ShareInviteDto } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { formatInstantDay } from "@/lib/format";
import { joinPath } from "@/lib/pending-invite";
import { useSettings } from "@/lib/settings-context";
import { useShared } from "@/lib/shared-context";
import type { Habit } from "@/lib/types";
import { ResendVerification } from "./resend-verification";
import { WhatFriendsSee } from "./what-friends-see";
import { tr } from "@/lib/i18n";

interface ShareDialogProps {
  /** The habit to share, or several to pick from. */
  habits: Habit[];
  trigger: React.ReactNode;
}

type Made = ShareInviteDto & { token: string };

/** Makes the link that invites one friend to a habit. Loop never contacts the friend: the user sends the link themselves. */
export function ShareDialog({ habits, trigger }: ShareDialogProps) {
  const { user } = useAuth();
  const { settings, update, flush } = useSettings();
  const { invites, reload, cancelInvite } = useShared();
  const [open, setOpen] = React.useState(false);
  const [pickedId, setPickedId] = React.useState("");
  const [name, setName] = React.useState("");
  const [made, setMade] = React.useState<Made | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const ids = React.useId();

  const habit = habits.find((h) => h.id === pickedId) ?? habits[0];
  const waiting = habit && invites.find((i) => i.habitId === habit.id);
  const needsName = !settings.name.trim();

  const onOpenChange = (o: boolean) => {
    if (busy) return;
    setOpen(o);
    if (o) {
      setMade(null);
      setError(undefined);
      setName("");
      setPickedId("");
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habit) return;
    if (needsName && !name.trim()) return setError(tr("Add your name, so your friend knows who you are."));
    setBusy(true);
    setError(undefined);
    try {
      if (needsName) update({ name: name.trim() });
      await flush(); // saved before the link is made: the invite shows the name
      setMade(await api.post<Made>("/shared/invites", { habitId: habit.id }));
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Couldn’t make a link. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id: string) => {
    setBusy(true);
    await cancelInvite(id);
    setBusy(false);
    setOpen(false);
  };

  if (!habit) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        {made ? (
          <InviteReady invite={made} busy={busy} onCancel={() => void cancel(made.id)} />
        ) : user && !user.emailVerified ? (
          <>
            <DialogHeader>
              <DialogTitle className="pr-8">{tr("Verify your email first")}</DialogTitle>
              <DialogDescription>{tr("Sharing needs a confirmed address, so we can tell you when a friend joins. Open the link we sent to {email}.", { email: user.email })}</DialogDescription>
            </DialogHeader>
            <ResendVerification />
          </>
        ) : (
          <form onSubmit={create} noValidate>
            <DialogHeader>
              <DialogTitle className="break-words pr-8">{habits.length > 1 ? tr("Share a habit") : tr("Share {name}", { name: habit.name })}</DialogTitle>
              <DialogDescription>{tr("Invite one friend to do this habit too. You each keep your own copy and build a streak together.")}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              {habits.length > 1 && (
                <Field label={tr("Habit")} htmlFor={`${ids}-habit`}>
                  <select id={`${ids}-habit`} value={habit.id} onChange={(e) => setPickedId(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                </Field>
              )}
              {needsName && (
                <Field label={tr("Your name, as your friend will see it")} htmlFor={`${ids}-name`}>
                  <Input id={`${ids}-name`} autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
              )}
              <WhatFriendsSee joining={false} />
              {waiting && (
                <p className="rounded-2xl bg-accent px-4 py-3 text-sm text-accent-foreground">
                  {tr("You made a link on this habit that nobody has used yet. It works until {date}. A new link replaces it.", { date: formatInstantDay(waiting.expiresAt) })}
                </p>
              )}
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <DialogFooter>
              {waiting ? (
                <Button type="button" variant="outline" className="text-red-700 dark:text-red-400" disabled={busy} onClick={() => void cancel(waiting.id)}>{tr("Cancel invite")}</Button>
              ) : (
                <DialogClose asChild>
                  <Button type="button" variant="outline" disabled={busy}>{tr("Cancel")}</Button>
                </DialogClose>
              )}
              <Button type="submit" disabled={busy}>
                <Link2 className="h-4 w-4" aria-hidden /> {busy ? tr("Making a link…") : waiting ? tr("Make a new link") : tr("Create invite link")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteReady({ invite, busy, onCancel }: { invite: Made; busy: boolean; onCancel: () => void }) {
  const url = `${window.location.origin}${joinPath(invite.token)}`;
  const input = React.useRef<HTMLInputElement>(null);
  const [message, setMessage] = React.useState("");
  const canShare = typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(tr("Link copied."));
    } catch {
      input.current?.select();
      setMessage(tr("Press and hold the link to copy it."));
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8">{tr("Send this to your friend")}</DialogTitle>
        <DialogDescription>
          {tr("The first person to open it and join shares {habit} with you, so send it to one friend only. It works until {date}.", { habit: invite.habitName, date: formatInstantDay(invite.expiresAt) })}
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-2">
        <Input ref={input} readOnly aria-label={tr("Invite link")} value={url} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 text-sm" />
        <Button type="button" onClick={() => void copy()} className="shrink-0 px-4">
          {message === tr("Link copied.") ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {tr("Copy")}
        </Button>
      </div>
      {canShare && (
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          // closing the phone's share sheet rejects; there's nothing to report
          onClick={() => void navigator.share({ title: "Loop", text: tr("Do “{habit}” with me on Loop:", { habit: invite.habitName }), url }).catch(() => undefined)}
        >
          <Share2 className="h-4 w-4" aria-hidden /> {tr("Share…")}
        </Button>
      )}
      <p role="status" className="mt-3 text-sm font-semibold text-success empty:hidden">{message}</p>
      <p className="mt-3 text-sm text-muted-foreground">{tr("Copy it now: for safety, Loop doesn’t show a link twice. We’ll email you when they join.")}</p>
      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="outline" className="text-red-700 dark:text-red-400" disabled={busy} onClick={onCancel}>{tr("Cancel invite")}</Button>
        <DialogClose asChild>
          <Button type="button">{tr("Done")}</Button>
        </DialogClose>
      </DialogFooter>
    </>
  );
}
