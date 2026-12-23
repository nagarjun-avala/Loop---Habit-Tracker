import type { ShareDto } from "./api-types";

export const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** What the friend did on the day shown, in full ("Ravi has done it") and for narrow screens ("Ravi did it"). */
export function friendLine({ friend }: ShareDto, past: boolean): { full: string; short: string } {
  const { name, status, week } = friend;
  if (status === "none") return { full: `You and ${name} start tomorrow`, short: `${name} starts tomorrow` };
  if (week) return { full: `${name} ${past ? "had" : "has"} ${week.done} of ${week.target} ${past ? "that" : "this"} week`, short: `${name} ${week.done} of ${week.target}` };
  if (status === "done") return past ? { full: `${name} did it`, short: `${name} did it` } : { full: `${name} has done it`, short: `${name} did it` };
  if (status === "missed") return { full: `${name} missed it`, short: `${name} missed it` };
  if (status === "off") return { full: `${name} ${past ? "had" : "has"} a day off`, short: `${name}: day off` };
  return { full: `${name} hasn’t done it yet`, short: `${name}: not yet` };
}

/** "8 days together", or null before there is a streak to show. */
export const togetherLine = ({ streak }: ShareDto) => (streak.current > 0 ? `${plural(streak.current, streak.unit)} together` : null);
