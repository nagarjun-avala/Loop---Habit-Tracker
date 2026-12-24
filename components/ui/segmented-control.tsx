import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  /** In English, marked with msgs(): the control shows them in the app's language. */
  options: readonly T[];
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid auto-cols-fr grid-flow-col [&:is(:lang(hi),:lang(te))]:auto-cols-[minmax(min-content,1fr)] gap-1 rounded-xl bg-muted p-1", className)}>
      {options.map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt)}
            className={cn(
              "min-h-9 whitespace-nowrap rounded-lg px-2 text-sm max-[379px]:[&:is(:lang(hi),:lang(te))]:whitespace-normal max-[379px]:[&:is(:lang(hi),:lang(te))]:px-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tr(opt)}
          </button>
        );
      })}
    </div>
  );
}
