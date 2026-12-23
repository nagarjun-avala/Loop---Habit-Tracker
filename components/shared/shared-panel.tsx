"use client";

import * as React from "react";
import { Check, Minus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ShareDetailDto, ShareDto, SharedDayStatus } from "@/lib/api-types";
import { formatDay, formatLongDate } from "@/lib/calendar";
import { useSettings } from "@/lib/settings-context";
import { useShared } from "@/lib/shared-context";
import { plural } from "@/lib/shared-text";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { FriendAvatar } from "./friend-avatar";
import { StopSharingButton } from "./stop-sharing-button";

const CELL: Record<SharedDayStatus, string> = {
  done: "bg-primary text-primary-foreground",
  missed: "border-[1.5px] border-red-700 text-red-700 dark:border-red-400 dark:text-red-400",
  off: "bg-muted text-muted-foreground",
  open: "border-[1.5px] border-dashed border-check",
  none: "",
};
const ICON = { done: Check, missed: X, off: Minus, open: null, none: null };
const label = (s: SharedDayStatus, weekly: boolean) =>
  ({ done: "Done", missed: "Missed", off: weekly ? "No check-in" : "Day off (streak holds)", open: "Not yet today", none: "Not sharing yet" })[s];

/** On a shared habit's history: both friends' recent days side by side, and the streak they share. */
export function SharedPanel({ share }: { share: ShareDto }) {
  const { key } = useShared();
  const { settings } = useSettings();
  const { data, error } = useApi<ShareDetailDto>(`/shared/${share.id}`, key);
  const { name } = share.friend;
  const panel = React.useRef<HTMLDivElement>(null);
  const loaded = !!data;

  // opened from the line on Today: this card arrives after the page, so go to it once it's there
  React.useEffect(() => {
    if (loaded && window.location.hash === "#shared") panel.current?.scrollIntoView({ block: "start" });
  }, [loaded]);

  // the list and this card are read separately; the newer one of the two is this one
  const { streak } = data ?? share;
  const weekly = streak.unit === "week";
  // in an "N a week" habit a day without a check-in isn't a miss by itself: the week is what counts
  const shown = (s: SharedDayStatus): SharedDayStatus => (weekly && s === "missed" ? "off" : s);
  const kinds = (["done", "missed", "off", "open"] as const).filter((k) => !(weekly && k === "missed"));
  const rows = [
    { who: "You", avatar: settings.name || "You", you: true, of: (d: ShareDetailDto["days"][number]) => shown(d.me) },
    { who: name, avatar: name, you: false, of: (d: ShareDetailDto["days"][number]) => shown(d.friend) },
  ];
  const nudge = data && nudgeText(data);

  return (
    <Card id="shared" ref={panel} role="region" aria-labelledby="shared-title" className="scroll-mt-6 px-5 py-6 md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="shared-title" className="break-words text-[22px] font-semibold">With {name}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Sharing since {formatDay(share.since)}</p>
        </div>
        <StopSharingButton share={share} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:gap-x-12">
        {[
          { term: "Streak together", value: plural(streak.current, streak.unit), strong: true },
          { term: "Best together", value: plural(streak.best, streak.unit) },
          { term: weekly ? "Weeks you both did it" : "Days you both did it", value: streak.counted ? `${streak.together} of ${streak.counted}` : "–" },
        ].map((s) => (
          <div key={s.term}>
            <dt className="text-sm text-muted-foreground">{s.term}</dt>
            <dd className={cn("font-display text-3xl font-semibold", s.strong && "text-success")}>{s.value}</dd>
          </div>
        ))}
      </dl>

      {error && !data ? (
        <p role="alert" className="mt-5 text-sm text-red-600 dark:text-red-400">Couldn’t load your days together. {error}</p>
      ) : !data ? (
        <Skeleton className="mt-5 h-24 w-full rounded-xl" />
      ) : data.days.length > 0 && (
        <>
          <table className="mt-5 w-full table-fixed border-separate border-spacing-x-1 border-spacing-y-1.5">
            <caption className="sr-only">You and {name}, day by day</caption>
            <thead>
              <tr>
                <th className="w-[72px] sm:w-24"><span className="sr-only">Who</span></th>
                {data.days.map((d, i) => (
                  <th key={d.date} scope="col" className={cn("text-xs font-normal text-muted-foreground", hideOnPhone(i, data.days.length))}>
                    <span aria-hidden>{Number(d.date.slice(8))}</span>
                    <span className="sr-only">{formatLongDate(d.date)}</span>
                  </th>
                ))}
                {/* a share only a few days old keeps small squares instead of stretching them */}
                {data.days.length < 15 && <th aria-hidden style={{ width: `${(15 - data.days.length) * 5}%` }} className="p-0 max-sm:hidden" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.who}>
                  <th scope="row" className="pr-1 text-left text-sm font-medium">
                    <span className="flex items-center gap-1.5"><FriendAvatar name={r.avatar} you={r.you} /><span className="truncate">{r.who}</span></span>
                  </th>
                  {data.days.map((d, i) => {
                    const s = r.of(d);
                    const Icon = ICON[s];
                    return (
                      <td key={d.date} className={cn("p-0", hideOnPhone(i, data.days.length))}>
                        <span className={cn("flex h-8 items-center justify-center rounded-lg", CELL[s])}>
                          {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
                          <span className="sr-only">{label(s, weekly)}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {kinds.map((k) => (
              <li key={k} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-3.5 w-3.5 rounded-[4px]", CELL[k])} />{label(k, weekly)}</li>
            ))}
          </ul>
        </>
      )}
      {nudge && <p className="mt-5 rounded-2xl bg-accent px-4 py-3 text-sm text-accent-foreground">{nudge}</p>}
    </Card>
  );
}

/** Phones have room for the last 7 days. */
const hideOnPhone = (i: number, n: number) => i < n - 7 && "max-sm:hidden";

function nudgeText(data: ShareDetailDto): string | null {
  const { friend, streak } = data;
  const today = data.days.at(-1);
  if (!today || friend.status === "none") return "You both start tomorrow, on a full day.";
  if (friend.week) return `${friend.name} has ${friend.week.done} of ${friend.week.target} this week.${streak.current > 0 ? "" : " When you both reach your target, your streak together starts."}`;
  if (today.me === "done" && today.friend === "done") return "You’ve both done today’s.";
  if (today.me === "open" && today.friend === "done") return `${friend.name} has done today’s. Do yours to make it ${plural(streak.current + 1, streak.unit)}.`;
  if (today.me === "done" && today.friend === "open") return `You’ve done today’s. ${friend.name} hasn’t yet.`;
  return null;
}
