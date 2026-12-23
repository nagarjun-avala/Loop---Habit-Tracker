"use client";

import * as React from "react";
import { resetMoneyMeta } from "./money";
import { api, ApiError, setUnauthorizedHandler } from "@/lib/api";
import type { MeDto } from "@/lib/api-types";
import { setFormatPrefs } from "@/lib/format";
import { currentLanguage, msg, tr } from "@/lib/i18n";

export type AuthStatus = "loading" | "authenticated" | "anonymous" | "error";

interface AuthContextValue {
  user: MeDto | null;
  status: AuthStatus;
  /** "two-step": the password was right, and the account needs a code next (verifyTwoStep). */
  login: (email: string, password: string) => Promise<"done" | "two-step">;
  /** The second sign-in step: a code from the authenticator app, or a backup code. Returns how many backup codes are left when one was used. */
  verifyTwoStep: (input: { code: string } | { backupCode: string }) => Promise<{ backupCodesLeft: number | null }>;
  register: (input: { email: string; password: string; name?: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-check the session (e.g. after the server was unreachable). */
  retry: () => Promise<void>;
  /** Quietly re-read the user (e.g. after verifying their email in another tab). */
  refreshUser: () => Promise<void>;
}

const NO_COOKIE = msg("You signed in, but this browser blocked the sign-in cookie, so you can’t stay signed in. This happens when the app and its server are on different websites (iPhones and some Android browsers block that). If you run this app, see “Hosting the app and the API on different servers” in the README.");

/** Signing in only counts if the very next request is recognised, which proves the cookie was stored and sent. */
async function confirmSession(): Promise<MeDto> {
  try {
    return await api.get<MeDto>("/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw new Error(tr(NO_COOKIE));
    throw e;
  }
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<MeDto | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  // Dates and times follow the account's region and clock from the first render of the app (lib/format.ts). Applied only when
  // the account's values change, so a re-render with an older copy never undoes a change just made in Settings.
  const appliedFormat = React.useRef("");
  const formatKey = user ? `${user.locale}|${user.timeFormat ?? ""}` : "";
  if (user && appliedFormat.current !== formatKey) {
    appliedFormat.current = formatKey;
    setFormatPrefs(user.locale, user.timeFormat ?? null);
  }

  const signedOut = React.useCallback(() => {
    resetMoneyMeta(); // the next account must not see this one's categories
    setUser(null);
    setStatus("anonymous");
  }, []);

  const retry = React.useCallback(async () => {
    setStatus("loading");
    try {
      setUser(await api.get<MeDto>("/me"));
      setStatus("authenticated");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) signedOut();
      else setStatus("error");
    }
  }, [signedOut]);

  React.useEffect(() => {
    void retry();
  }, [retry]);

  // any request that comes back 401 (session expired or revoked) sends the user to the login page
  React.useEffect(() => {
    setUnauthorizedHandler(signedOut);
    return () => setUnauthorizedHandler(undefined);
  }, [signedOut]);

  const login = React.useCallback(async (email: string, password: string) => {
    const r = await api.post<{ twoStepRequired?: boolean }>("/auth/login", { email, password });
    if (r?.twoStepRequired) return "two-step" as const;
    setUser(await confirmSession());
    setStatus("authenticated");
    return "done" as const;
  }, []);

  const verifyTwoStep = React.useCallback(async (input: { code: string } | { backupCode: string }) => {
    const r = await api.post<{ usedBackupCode?: boolean; backupCodesLeft?: number }>("/auth/two-step", input);
    setUser(await confirmSession());
    setStatus("authenticated");
    return { backupCodesLeft: r?.usedBackupCode ? (r.backupCodesLeft ?? 0) : null };
  }, []);

  const register = React.useCallback(async (input: { email: string; password: string; name?: string }) => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // the browser's language picks the region for dates and times (changeable in Settings)
    await api.post("/auth/register", { ...input, timezone, locale: navigator.language, language: currentLanguage() });
    setUser(await confirmSession());
    setStatus("authenticated");
  }, []);

  const logout = React.useCallback(async () => {
    await api.post("/auth/logout", {}).catch(() => undefined);
    signedOut();
  }, [signedOut]);

  const refreshUser = React.useCallback(async () => {
    try {
      setUser(await api.get<MeDto>("/me"));
    } catch {
      /* keep what we have; a 401 is handled globally */
    }
  }, []);

  const value = React.useMemo(
    () => ({ user, status, login, verifyTwoStep, register, logout, retry, refreshUser }),
    [user, status, login, verifyTwoStep, register, logout, retry, refreshUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
