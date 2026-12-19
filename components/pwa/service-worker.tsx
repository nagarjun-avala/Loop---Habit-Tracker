"use client";

import * as React from "react";
import { listenForInstall } from "@/lib/install";

/**
 * Starts listening for the browser's install offer, and registers the service worker in production builds
 * (the offline page and saved app files). Development and the e2e tests run without one, so a stale saved file never hides a change.
 */
// as soon as this file loads, before React has even rendered: the browser's install offer can come early
if (typeof window !== "undefined") listenForInstall();

export function ServiceWorker() {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // not fatal: the app works the same without it, just without the offline page
    });
  }, []);
  return null;
}
