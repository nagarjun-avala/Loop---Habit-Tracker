import Link from "next/link";
import type { ShareDto } from "@/lib/api-types";
import { friendLine, togetherLine } from "@/lib/shared-text";
import { cn } from "@/lib/utils";
import { FriendAvatar } from "./friend-avatar";

/** Under a shared habit on Today: how the friend is doing on the day shown, and the streak you share. Opens the full comparison. */
export function FriendChip({ share, past }: { share: ShareDto; past: boolean }) {
  const line = friendLine(share, past);
  const together = togetherLine(share);
  const did = share.friend.status === "done" && !share.friend.week;
  return (
    <Link
      href={`/habits/${share.habitId}#shared`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-[13px] transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        did ? "border-accent-border bg-accent text-foreground" : "text-muted-foreground"
      )}
    >
      <FriendAvatar name={share.friend.name} size="sm" />
      <span className="truncate sm:hidden">{line.short}</span>
      <span className="hidden truncate sm:inline">{line.full}</span>
      {together && <span className="shrink-0 whitespace-nowrap font-semibold text-success">{together}</span>}
    </Link>
  );
}
