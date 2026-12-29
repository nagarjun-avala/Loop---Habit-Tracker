"use client";

import { X } from "lucide-react";
import { dismissNotice, useNotice } from "@/lib/notify";
import { tr } from "@/lib/i18n";

export function NoticeBanner() {
  const notice = useNotice();
  if (!notice) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-20 z-40 flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm shadow-lg md:inset-x-auto md:bottom-6 md:right-6 md:max-w-sm"
    >
      <p className="flex-1">{notice.message}</p>
      {notice.action && (
        <button
          type="button"
          onClick={() => {
            notice.action!.run();
            dismissNotice();
          }}
          className="min-h-9 rounded-lg px-2.5 font-semibold text-success hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {notice.action.label}
        </button>
      )}
      <button type="button" aria-label={tr("Dismiss")} onClick={dismissNotice} className="rounded-full p-1 text-muted-foreground hover:bg-muted">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
