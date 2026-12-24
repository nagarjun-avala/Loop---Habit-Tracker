import type { ShareDto } from "./api-types";
import { countOf, tr } from "@/lib/i18n";

/** What the friend did on the day shown, in full ("Ravi has done it") and for narrow screens ("Ravi did it"). */
export function friendLine({ friend }: ShareDto, past: boolean): { full: string; short: string } {
  const { name, status, week } = friend;
  if (status === "none") return { full: tr("You and {name} start tomorrow", { name }), short: tr("{name} starts tomorrow", { name }) };
  if (week) return {
      full: past ? tr("{name} had {done} of {target} that week", { name, done: week.done, target: week.target }) : tr("{name} has {done} of {target} this week", { name, done: week.done, target: week.target }),
      short: tr("{name} {done} of {target}", { name, done: week.done, target: week.target }),
    };
  if (status === "done") return past ? { full: tr("{name} did it", { name }), short: tr("{name} did it", { name }) } : { full: tr("{name} has done it", { name }), short: tr("{name} did it", { name }) };
  if (status === "missed") return { full: tr("{name} missed it", { name }), short: tr("{name} missed it", { name }) };
  if (status === "off") return { full: past ? tr("{name} had a day off", { name }) : tr("{name} has a day off", { name }), short: tr("{name}: day off", { name }) };
  return { full: tr("{name} hasn’t done it yet", { name }), short: tr("{name}: not yet", { name }) };
}

/** "8 days together", or null before there is a streak to show. */
export const togetherLine = ({ streak }: ShareDto) => (streak.current > 0 ? tr("{streak} together", { streak: countOf(streak.current, streak.unit) }) : null);
