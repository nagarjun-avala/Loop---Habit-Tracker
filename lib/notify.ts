"use client";

import * as React from "react";

/** A button in the message, such as Undo. */
export interface NoticeAction {
  label: string;
  run: () => void;
}

let notice: { message: string; action?: NoticeAction } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Show a short message to the user (auto-dismisses), with a button if there is something to do about it. */
export function notify(message: string, action?: NoticeAction) {
  notice = { message, action };
  emit();
  clearTimeout(timer);
  timer = setTimeout(dismissNotice, action ? 8000 : 5000);
}

export function dismissNotice() {
  notice = null;
  emit();
}

export function useNotice() {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => notice,
    () => null
  );
}
