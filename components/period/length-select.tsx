import { Field } from "@/components/ui/field";
import { countOf } from "@/lib/i18n";

interface LengthSelectProps {
  id: string;
  label: string;
  /** What the empty choice says. */
  none: string;
  /** Shortest and longest, in days. */
  range: readonly [number, number];
  value: number | null;
  onChange: (days: number | null) => void;
}

/** A number of days, or none. */
export function LengthSelect({ id, label, none, range: [from, to], value, onChange }: LengthSelectProps) {
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <option value="">{none}</option>
        {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => <option key={n} value={n}>{countOf(n, "day")}</option>)}
      </select>
    </Field>
  );
}
