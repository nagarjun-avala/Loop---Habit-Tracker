"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ShareDto } from "@/lib/api-types";
import { useShared } from "@/lib/shared-context";
import { tr } from "@/lib/i18n";

export const QUIET_RED = "min-h-9 px-4 text-sm text-red-700 dark:text-red-400";

export function StopSharingButton({ share }: { share: ShareDto }) {
  const { stopSharing } = useShared();
  const { name } = share.friend;
  return (
    <ConfirmDialog
      trigger={<Button variant="outline" className={`shrink-0 ${QUIET_RED}`} aria-label={tr("Stop sharing {habit} with {name}", { habit: share.habitName, name })}>{tr("Stop sharing")}</Button>}
      title={tr("Stop sharing with {name}?", { name })}
      description={tr("You and {name} stop seeing each other’s days on “{habit}” straight away, and your streak together ends. You each keep your own habit and its history.", { name, habit: share.habitName })}
      confirmLabel={tr("Stop sharing")}
      destructive
      onConfirm={() => void stopSharing(share.id)}
    />
  );
}
