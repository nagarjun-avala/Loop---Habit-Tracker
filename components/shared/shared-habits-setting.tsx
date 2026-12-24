"use client";

import * as React from "react";
import Link from "next/link";
import { Link2, UserPlus } from "lucide-react";
import { HabitBadge } from "@/components/habits/habit-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, formatInstantDay } from "@/lib/format";
import { useHabits } from "@/lib/habits-context";
import { useShared } from "@/lib/shared-context";
import { ShareDialog } from "./share-dialog";
import { QUIET_RED, StopSharingButton } from "./stop-sharing-button";
import { tr } from "@/lib/i18n";

const ROW = "flex items-center gap-3 border-b border-muted py-3 last:border-0";

/** Everyone who can see something in this account, with a way to stop each one. */
export function SharedHabitsSetting() {
  const { habits } = useHabits();
  const { shares, invites, status, cancelInvite, reload } = useShared();
  const loaded = status !== "loading";

  // the "a friend joined" email links here
  React.useEffect(() => {
    if (loaded && window.location.hash === "#shared-habits") document.getElementById("shared-habits")?.scrollIntoView({ block: "start" });
  }, [loaded]);

  if (status === "loading") return <Skeleton className="h-14 w-full rounded-xl" />;
  if (status === "error") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load your shared habits.")}</p>
        <Button variant="outline" className="min-h-9 px-4 text-sm" onClick={reload}>{tr("Try again")}</Button>
      </div>
    );
  }

  const badge = (habitId: string, name: string) => {
    const h = habits.find((x) => x.id === habitId);
    return <HabitBadge name={name} icon={h?.icon ?? null} color={h?.color ?? null} className="max-[359px]:hidden" />;
  };
  const free = habits.filter((h) => h.kind !== "break" && !shares.some((s) => s.habitId === h.id));

  return (
    <>
      {shares.length + invites.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tr("You aren’t sharing anything. Share a habit to keep a streak with a friend.")}</p>
      ) : (
        <ul aria-label={tr("Shared habits")}>
          {shares.map((s) => (
            <li key={s.id} className={ROW}>
              {badge(s.habitId, s.habitName)}
              <div className="min-w-0 flex-1">
                <Link href={`/habits/${s.habitId}#shared`} className="break-words rounded-sm text-base font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{s.habitName}</Link>
                <p className="break-words text-sm text-muted-foreground">{tr("With {name} since {since}", { name: s.friend.name, since: formatDay(s.since) })}</p>
              </div>
              <StopSharingButton share={s} />
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id} className={ROW}>
              {badge(i.habitId, i.habitName)}
              <div className="min-w-0 flex-1">
                <p className="break-words text-base font-medium">{i.habitName}</p>
                <p className="text-sm text-muted-foreground"><Link2 className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />{tr("Link not used yet · works until {date}", { date: formatInstantDay(i.expiresAt) })}</p>
              </div>
              <Button variant="outline" className={`shrink-0 ${QUIET_RED}`} aria-label={tr("Cancel the invite to {habit}", { habit: i.habitName })} onClick={() => void cancelInvite(i.id)}>{tr("Cancel invite")}</Button>
            </li>
          ))}
        </ul>
      )}
      <ShareDialog habits={free} trigger={<Button variant="outline" className="mt-4"><UserPlus className="h-4 w-4" aria-hidden /> {tr("Share a habit")}</Button>} />
    </>
  );
}
