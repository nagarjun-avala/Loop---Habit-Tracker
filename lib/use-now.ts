"use client";

import * as React from "react";
import { TODAY_LABEL } from "@/lib/constants";

/** Greeting and date label computed after mount, so SSR and first client render match. */
export function useNow() {
  const [now, setNow] = React.useState({ greeting: "Good morning", dateLabel: TODAY_LABEL });

  React.useEffect(() => {
    const update = () => {
      const d = new Date();
      const h = d.getHours();
      const greeting = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
      const dateLabel = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
      setNow((n) => (n.greeting === greeting && n.dateLabel === dateLabel ? n : { greeting, dateLabel }));
    };
    update();
    // keep the greeting and date right in a tab that stays open for hours
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return now;
}
