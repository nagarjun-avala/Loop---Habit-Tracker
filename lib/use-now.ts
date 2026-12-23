"use client";

import * as React from "react";
import { TODAY_LABEL } from "@/lib/constants";
import { formatTodayLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";

/** Greeting and date label computed after mount, so SSR and first client render match. */
export function useNow() {
  const [now, setNow] = React.useState(() => ({ greeting: tr("Good morning"), dateLabel: tr(TODAY_LABEL) }));

  React.useEffect(() => {
    const update = () => {
      const d = new Date();
      const h = d.getHours();
      const greeting = h < 12 ? tr("Good morning") : h < 17 ? tr("Good afternoon") : tr("Good evening");
      const dateLabel = formatTodayLabel(d);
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
