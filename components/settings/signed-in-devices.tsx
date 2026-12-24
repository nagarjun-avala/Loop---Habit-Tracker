"use client";

import { formatInstantDay } from "@/lib/format";
import * as React from "react";
import { Laptop, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeviceRowsSkeleton } from "@/components/skeletons/blocks";
import { api } from "@/lib/api";
import type { SessionDto } from "@/lib/api-types";
import { notify } from "@/lib/notify";
import { describeUserAgent } from "@/lib/user-agent";
import { tr } from "@/lib/i18n";

const MOBILE = /iPhone|iPad|Android|Mobile/;
const when = (iso: string) => formatInstantDay(iso);

/** Every browser signed in to this account, with a way to sign the others out. */
export function SignedInDevices() {
  const [sessions, setSessions] = React.useState<SessionDto[] | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      setSessions((await api.get<{ sessions: SessionDto[] }>("/me/sessions")).sessions);
    } catch {
      setSessions([]);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const signOut = async (id: string | "others") => {
    setBusy(id);
    try {
      await api.del(id === "others" ? "/me/sessions" : `/me/sessions/${id}`);
      setSessions((xs) => (xs ?? []).filter((s) => (id === "others" ? s.current : s.id !== id)));
    } catch {
      notify(tr("Couldn’t sign that device out. Try again."));
    } finally {
      setBusy(null);
    }
  };

  if (sessions === null) {
    return (
      <div aria-busy="true">
        <span className="sr-only" role="status">{tr("Loading devices…")}</span>
        <DeviceRowsSkeleton />
      </div>
    );
  }
  const others = sessions.filter((s) => !s.current);

  return (
    <>
      <ul aria-label={tr("Signed-in devices")}>
        {sessions.map((s) => {
          const name = describeUserAgent(s.userAgent);
          const Icon = s.userAgent && MOBILE.test(s.userAgent) ? Smartphone : Laptop;
          return (
            <li key={s.id} className="flex items-center gap-3 border-b border-muted py-2 last:border-0">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium">
                  {name}
                  {s.current && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{tr("This device")}</span>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {tr("Signed in {when} · Last active {when2}", { when: when(s.createdAt), when2: when(s.lastUsedAt) })}
                </p>
              </div>
              {!s.current && (
                <Button variant="outline" className="min-h-9 shrink-0 px-4 text-sm" disabled={busy !== null} onClick={() => void signOut(s.id)} aria-label={tr("Sign out {name}", { name })}>
                  {tr("Sign out")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {others.length > 0 && (
        <Button variant="outline" className="mt-4" disabled={busy !== null} onClick={() => void signOut("others")}>
          {tr("Sign out all other devices")}
        </Button>
      )}
    </>
  );
}
