"use client";

import * as React from "react";

/** Chrome's install event. Not in TypeScript's DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * How this browser can install Loop:
 * - "installed": running as the installed app (its own window)
 * - "prompt": the browser offered its install prompt (Chrome, Edge, Samsung Internet, Android Chrome)
 * - "ios": iPhone or iPad, where it's done by hand from the Share menu
 * - "unsupported": no way to install here (Firefox desktop, older browsers)
 */
export type InstallState = "installed" | "prompt" | "ios" | "unsupported";

let deferred: InstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIOS(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints) {
  // iPadOS says "Macintosh" but has a touch screen
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

function current(): InstallState {
  if (installedNow || standalone()) return "installed";
  if (deferred) return "prompt";
  if (isIOS()) return "ios";
  return "unsupported";
}

let started = false;
/** Called once, as early as possible: the browser fires its install event soon after the page loads, often before Settings is open. */
export function listenForInstall() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // no mini-bar: the Settings card offers it instead
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedNow = true;
    emit();
  });
}

/** Opens the browser's own install prompt. Returns true if the person installed it. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null; // the browser allows each event to be used once
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") installedNow = true;
  emit();
  return outcome === "accepted";
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The install state, kept up to date. "unsupported" during server rendering. */
export function useInstallState(): InstallState {
  return React.useSyncExternalStore(subscribe, current, () => "unsupported");
}
