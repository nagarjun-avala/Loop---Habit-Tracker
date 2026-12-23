import { msg } from "@/lib/i18n";

/** The ranges every analytics card offers. The year comes with Loop Plus. Show the label with tr(). */
export const RANGE_OPTIONS = [
  { days: 7, label: msg("7 days") },
  { days: 30, label: msg("30 days") },
  { days: 90, label: msg("90 days") },
  { days: 365, label: msg("Year"), advanced: true },
] as const;
