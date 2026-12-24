import type { TimedGroup, TimeOfDay } from "./types";
import { msg, msgs } from "@/lib/i18n";

/** Date label shown until the real date is known on the client. */
export const TODAY_LABEL = msg("Today");

/** The groups you pick between when a habit has a time. */
export const timedGroups: TimedGroup[] = [...msgs("Morning", "Afternoon", "Evening")];

/** Every group, in the order they are listed. Anytime comes last. */
export const groupOrder: TimeOfDay[] = [...timedGroups, msg("Anytime")];
