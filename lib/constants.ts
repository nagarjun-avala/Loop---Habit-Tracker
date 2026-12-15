import type { TimedGroup, TimeOfDay } from "./types";

/** Date label shown until the real date is known on the client. */
export const TODAY_LABEL = "Today";

/** The groups you pick between when a habit has a time. */
export const timedGroups: TimedGroup[] = ["Morning", "Afternoon", "Evening"];

/** Every group, in the order they are listed. Anytime comes last. */
export const groupOrder: TimeOfDay[] = [...timedGroups, "Anytime"];
