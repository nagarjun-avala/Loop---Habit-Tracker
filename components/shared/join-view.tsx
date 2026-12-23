"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CloudOff, Link2Off, PartyPopper } from "lucide-react";
import { HabitBadge } from "@/components/habits/habit-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import type { HabitDto, InvitePreviewDto, ShareDto, ShareInviteDto } from "@/lib/api-types";
import { useAuth } from "@/lib/auth-context";
import { colorFrom, iconFrom } from "@/lib/habit-look";
import { forgetInvite, rememberInvite } from "@/lib/pending-invite";
import { describeSchedule } from "@/lib/schedule";
import { groupForTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { FriendAvatar } from "./friend-avatar";
import { ResendVerification } from "./resend-verification";
import { WhatFriendsSee } from "./what-friends-see";

/** Where an invite link leads: who sent it, exactly what both will see, and joining. Works signed out too. */
export function JoinView() {
  const token = useSearchParams().get("token") ?? "";
  const { status, user } = useAuth();
  const [invite, setInvite] = React.useState<InvitePreviewDto | null>(null);
  const [problem, setProblem] = React.useState<{ gone: boolean; message: string } | null>(null);
  const [joined, setJoined] = React.useState<ShareDto | null>(null);

  const load = React.useCallback(async () => {
    setProblem(null);
    if (!token) return setProblem({ gone: true, message: "This link is incomplete. Copy the whole link your friend sent." });
    try {
      setInvite(await api.post<InvitePreviewDto>("/share-invites/preview", { token }));
    } catch (e) {
      const gone = e instanceof ApiError && e.status >= 400 && e.status < 429;
      if (gone) forgetInvite();
      setProblem({ gone, message: e instanceof Error ? e.message : "Something went wrong." });
    }
  }, [token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (joined) {
    const { name, status: friendStatus } = joined.friend;
    return (
      <Shown>
        <EmptyState
          icon={PartyPopper}
          title={`You and ${name} are sharing ${joined.habitName}`}
          description={friendStatus === "none" ? "Your streak together starts tomorrow, on a full day for you both." : `Do it on the same days as ${name} and your streak together grows. You can stop at any time in Settings.`}
          action={<Button asChild><Link href="/">Go to Today</Link></Button>}
        />
      </Shown>
    );
  }
  if (problem) {
    return (
      <Shown>
        <EmptyState
          icon={problem.gone ? Link2Off : CloudOff}
          title={problem.gone ? "This invite doesn’t work" : "Couldn’t open the invite"}
          description={problem.message}
          action={problem.gone ? <Button asChild><Link href="/">Go to Loop</Link></Button> : <Button onClick={() => void load()}>Try again</Button>}
        />
      </Shown>
    );
  }
  if (!invite || status === "loading") {
    return (
      <Card className="flex w-full max-w-md flex-col items-center gap-4" aria-busy="true">
        <span className="sr-only" role="status">Loading the invite…</span>
        <Skeleton className="h-16 w-16 rounded-full" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </Card>
    );
  }

  const { habit, from } = invite;
  return (
    <Card className="w-full max-w-md px-5 md:px-7">
      <div className="flex flex-col items-center text-center">
        <FriendAvatar name={from} size="xl" />
        <h1 className="mt-3.5 max-w-full break-words text-2xl font-semibold">{from} invited you to share a habit</h1>
        <div className="mt-4 flex max-w-full items-center gap-3 text-left">
          <HabitBadge name={habit.name} icon={iconFrom(habit.icon)} color={colorFrom(habit.color)} />
          <div className="min-w-0">
            <p className="break-words font-medium">{habit.name}</p>
            <p className="text-sm text-muted-foreground">
              {describeSchedule(habit.schedule)}
              {habit.goal && ` · Goal ${habit.goal.target}${habit.goal.unit ? ` ${habit.goal.unit}` : ""}`}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-5"><WhatFriendsSee from="from the day you join" /></div>
      <div className="mt-5">
        {status !== "authenticated" || !user ? (
          <SignInFirst token={token} />
        ) : !user.emailVerified ? (
          <VerifyFirst token={token} email={user.email} />
        ) : (
          <JoinForm token={token} invite={invite} onJoined={setJoined} onGone={(message) => setProblem({ gone: true, message })} />
        )}
      </div>
    </Card>
  );
}

const Shown = ({ children }: { children: React.ReactNode }) => <div className="w-full max-w-md">{children}</div>;

function SignInFirst({ token }: { token: string }) {
  const remember = () => rememberInvite(token);
  return (
    <div className="flex flex-col gap-2.5">
      <Button asChild><Link href="/register" onClick={remember}>Create a free account</Link></Button>
      <Button asChild variant="outline"><Link href="/login" onClick={remember}>Log in</Link></Button>
      <p className="mt-1 text-center text-sm text-muted-foreground">You’ll come straight back to this invite.</p>
    </div>
  );
}

function VerifyFirst({ token, email }: { token: string; email: string }) {
  // the link in that email brings them back here
  React.useEffect(() => rememberInvite(token), [token]);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">One more step: verify your email</h2>
        <p className="mt-1 break-words text-sm text-muted-foreground">Open the link we sent to {email}. It brings you back to this invite.</p>
      </div>
      <ResendVerification />
    </div>
  );
}

function JoinForm({ token, invite, onJoined, onGone }: { token: string; invite: InvitePreviewDto; onJoined: (s: ShareDto) => void; onGone: (message: string) => void }) {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const { habit, from } = invite;
  const weekly = habit.schedule.type === "weekly";
  const [mine, setMine] = React.useState<HabitDto[]>([]);
  const [how, setHow] = React.useState<"new" | "own">("new");
  const [ownId, setOwnId] = React.useState("");
  const [time, setTime] = React.useState("");
  const [name, setName] = React.useState("");
  const [askName, setAskName] = React.useState(!user?.name?.trim());
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();

  // their own habits that could be linked: counted the same way (days or weeks), and not shared already
  React.useEffect(() => {
    let cancelled = false;
    Promise.all([api.get<{ habits: HabitDto[] }>("/habits"), api.get<{ shares: ShareDto[]; invites: ShareInviteDto[] }>("/shared")])
      .then(([h, s]) => {
        if (cancelled) return;
        const taken = new Set(s.shares.map((x) => x.habitId));
        const fits = h.habits.filter((x) => x.kind !== "break" && !taken.has(x.id) && (x.schedule.type === "weekly") === weekly);
        setMine(fits);
        setOwnId(fits.find((x) => x.name.trim().toLowerCase() === habit.name.trim().toLowerCase())?.id ?? fits[0]?.id ?? "");
      })
      .catch(() => undefined); // joining as a new habit still works
    return () => {
      cancelled = true;
    };
  }, [weekly, habit.name]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (askName && !name.trim()) return setError(`Add your name, so ${from} knows it’s you.`);
    setBusy(true);
    setError(undefined);
    try {
      if (askName) {
        await api.patch("/me", { name: name.trim() });
        void refreshUser();
      }
      const share = await api.post<ShareDto>("/shared/join", how === "own" && ownId ? { token, habitId: ownId } : { token, group: time ? groupForTime(time) : "Anytime", time: time || null });
      forgetInvite();
      onJoined(share);
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVITE_GONE") {
        forgetInvite();
        return onGone(err.message);
      }
      if (err instanceof ApiError && err.code === "NAME_REQUIRED") setAskName(true);
      setError(err instanceof Error ? err.message : "Couldn’t join. Try again.");
      setBusy(false);
    }
  };

  const options = [
    { value: "new" as const, title: "As a new habit", detail: `${habit.name}, ${describeSchedule(habit.schedule).toLowerCase()}. You can change it later.`, disabled: false },
    { value: "own" as const, title: "Use a habit I have", detail: mine.length ? "Link one you already do. Its past stays private." : weekly ? "You have no other habit counted in times a week." : "You have no other habit with set days.", disabled: mine.length === 0 },
  ];

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-[15px] font-semibold">Add it to your Loop</legend>
        <div className="flex flex-col gap-2.5">
          {options.map((o) => (
            <label key={o.value} className={cn("flex items-center gap-3 rounded-2xl border px-4 py-3", how === o.value ? "border-primary ring-1 ring-primary dark:border-success dark:ring-success" : "border-input", !o.disabled && "cursor-pointer")}>
              <input type="radio" name="how" value={o.value} checked={how === o.value} disabled={o.disabled} onChange={() => setHow(o.value)} className="h-4 w-4 shrink-0 accent-[var(--primary)]" />
              <span className="min-w-0">
                <span className={cn("block font-medium", o.disabled && "text-muted-foreground")}>{o.title}</span>
                <span className="block break-words text-sm text-muted-foreground">{o.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {how === "own" ? (
        <Field label="Your habit" htmlFor="join-habit">
          <select id="join-habit" value={ownId} onChange={(e) => setOwnId(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {mine.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </Field>
      ) : (
        <Field label="Your time (optional)" htmlFor="join-time">
          <Input id="join-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
      )}
      {askName && (
        <Field label={`Your name, as ${from} will see it`} htmlFor="join-name">
          <Input id="join-name" autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      )}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex flex-col gap-2.5">
        <Button type="submit" disabled={busy} className="whitespace-normal">{busy ? "Joining…" : `Join ${from}`}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => { forgetInvite(); router.push("/"); }}>Not now</Button>
        <p className="break-words text-center text-sm text-muted-foreground">Joining as {user?.email}</p>
      </div>
    </form>
  );
}
