"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ShareDto } from "@/lib/api-types";
import { useShared } from "@/lib/shared-context";

export const QUIET_RED = "min-h-9 px-4 text-sm text-red-700 dark:text-red-400";

export function StopSharingButton({ share }: { share: ShareDto }) {
  const { stopSharing } = useShared();
  const { name } = share.friend;
  return (
    <ConfirmDialog
      trigger={<Button variant="outline" className={`shrink-0 ${QUIET_RED}`} aria-label={`Stop sharing ${share.habitName} with ${name}`}>Stop sharing</Button>}
      title={`Stop sharing with ${name}?`}
      description={`You and ${name} stop seeing each other’s days on “${share.habitName}” straight away, and your streak together ends. You each keep your own habit and its history.`}
      confirmLabel="Stop sharing"
      destructive
      onConfirm={() => void stopSharing(share.id)}
    />
  );
}
