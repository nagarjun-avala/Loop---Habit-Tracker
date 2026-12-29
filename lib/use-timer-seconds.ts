"use client";

import * as React from "react";
import { secondsOf, type HabitTimer } from "./habit-timer";

/** How far a timer is, drawn again each second while it runs. */
export function useTimerSeconds(timer: HabitTimer | null) {
  const [, setSeconds] = React.useState(0);
  React.useEffect(() => {
    if (!timer?.running) return;
    // looks a few times a second, so the shown second never lags; it only draws when the number changes
    const id = setInterval(() => setSeconds(secondsOf(timer)), 250);
    return () => clearInterval(id);
  }, [timer]);
  return timer ? secondsOf(timer) : 0;
}
