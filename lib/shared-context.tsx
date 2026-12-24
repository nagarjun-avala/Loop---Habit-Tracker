"use client";

import * as React from "react";
import { api, ApiError } from "@/lib/api";
import type { ShareDto, ShareInviteDto } from "@/lib/api-types";
import { useHabits } from "@/lib/habits-context";
import { notify } from "@/lib/notify";
import { useApi } from "@/lib/use-api";
import { tr } from "@/lib/i18n";

interface SharedList {
  shares: ShareDto[];
  invites: ShareInviteDto[];
}

interface SharedContextValue extends SharedList {
  status: "loading" | "ready" | "error";
  /** Changes whenever shared habits should be read again. */
  key: string;
  /** Read everything again (after sharing or cancelling). */
  reload: () => void;
  /** Ends sharing for both friends. */
  stopSharing: (id: string) => Promise<void>;
  cancelInvite: (id: string) => Promise<void>;
}

const SharedContext = React.createContext<SharedContextValue | null>(null);
const NONE: SharedList = { shares: [], invites: [] };

/** Coming back to the page re-reads what friends did, but not more often than this. */
const RETURN_GAP_MS = 5_000;

/** Habits shared with friends, as they stand today. Re-read after every change of your own and when you come back to the page. */
export function SharedProvider({ children }: { children: React.ReactNode }) {
  const { today, version } = useHabits();
  const [reads, setReads] = React.useState(0);
  const key = `${version}|${reads}`;
  const { data, error } = useApi<SharedList>(today ? "/shared" : null, key);
  const reload = React.useCallback(() => setReads((n) => n + 1), []);

  React.useEffect(() => {
    let last = Date.now();
    const onReturn = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < RETURN_GAP_MS) return;
      last = Date.now();
      reload();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [reload]);

  const end = React.useCallback(
    async (path: string, failed: string) => {
      try {
        await api.del(path);
      } catch (e) {
        // already gone: the friend stopped first, or the link was used
        if (!(e instanceof ApiError && e.status === 404)) notify(failed);
      }
      reload();
    },
    [reload]
  );
  const stopSharing = React.useCallback((id: string) => end(`/shared/${id}`, tr("Couldn’t stop sharing. Try again.")), [end]);
  const cancelInvite = React.useCallback((id: string) => end(`/shared/invites/${id}`, tr("Couldn’t cancel that invite. Try again.")), [end]);

  const value = React.useMemo(
    () => ({ ...(data ?? NONE), status: data ? ("ready" as const) : error ? ("error" as const) : ("loading" as const), key, reload, stopSharing, cancelInvite }),
    [data, error, key, reload, stopSharing, cancelInvite]
  );
  return <SharedContext.Provider value={value}>{children}</SharedContext.Provider>;
}

export function useShared() {
  const ctx = React.useContext(SharedContext);
  if (!ctx) throw new Error("useShared must be used within SharedProvider");
  return ctx;
}

/** Shared habits by habit id, as they stood on `date`. */
export function useSharedOn(date: string): Map<string, ShareDto> {
  const { today } = useHabits();
  const { shares, key } = useShared();
  const past = !!date && date !== today;
  const { data } = useApi<SharedList>(past ? `/shared?date=${date}` : null, key);
  // the last day's answer is kept while the next one loads, so remember which day it belongs to
  const [shown, setShown] = React.useState<{ date: string; data?: SharedList }>({ date });
  if (past && data && shown.data !== data) setShown({ date, data });
  const list = !past ? shares : shown.date === date ? shown.data?.shares : undefined;
  return React.useMemo(() => new Map((list ?? []).map((s) => [s.habitId, s])), [list]);
}
