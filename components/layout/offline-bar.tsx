"use client";

import * as React from "react";
import { WifiOff } from "lucide-react";
import { tr } from "@/lib/i18n";

const subscribe = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

/** A slim bar across the top while the device has no connection. What's on screen stays; changes can't be saved until it's back. */
export function OfflineBar() {
  const online = React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-semibold text-red-800 dark:border-red-950 dark:bg-[#3A2420] dark:text-[#F08A70]"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      {tr("Offline. Changes won’t save until you’re back.")}
    </div>
  );
}
