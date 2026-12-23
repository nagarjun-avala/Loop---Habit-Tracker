"use client";

/**
 * The invite someone was looking at when they left to sign in, sign up or verify their email, so each of those can bring them
 * back to it. Kept in this browser only (the email link may open in another tab), and forgotten after a day.
 */
const KEY = "loop_pending_invite";
const KEEP_MS = 24 * 60 * 60 * 1000;

export function rememberInvite(token: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, at: Date.now() }));
  } catch {
    /* private window: they can open the link again */
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was kept */
  }
}

export const joinPath = (token: string) => `/join?token=${encodeURIComponent(token)}`;

function pendingToken(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { token?: unknown; at?: unknown } | null;
    if (typeof saved?.token === "string" && typeof saved.at === "number" && Date.now() - saved.at < KEEP_MS) return saved.token;
  } catch {
    /* unreadable: treat as none */
  }
  return null;
}

/** Where to go once signed in: back to the invite, or Today. */
export function afterSignIn(): string {
  const token = pendingToken();
  return token ? joinPath(token) : "/";
}
