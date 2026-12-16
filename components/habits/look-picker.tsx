"use client";

import * as React from "react";
import { Ban, Check } from "lucide-react";
import { HABIT_COLOR_KEYS, HABIT_COLORS, HABIT_ICON_KEYS, HABIT_ICONS, type HabitColor, type HabitIcon } from "@/lib/habit-look";
import { cn } from "@/lib/utils";
import { HabitBadge } from "./habit-badge";

interface LookPickerProps {
  name: string;
  icon: HabitIcon | null;
  color: HabitColor | null;
  onIconChange: (icon: HabitIcon | null) => void;
  onColorChange: (color: HabitColor | null) => void;
}

const OPTION = "flex items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** A preview of the habit's badge; "Change" opens the colour and icon choices under it. */
export function LookPicker({ name, icon, color, onIconChange, onColorChange }: LookPickerProps) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const summary = [icon ? HABIT_ICONS[icon].label : "No icon", color ? HABIT_COLORS[color].label : "No colour"].join(" · ");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <HabitBadge name={name || "?"} icon={icon} color={color} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Icon and colour</p>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-label={open ? "Done choosing icon and colour" : "Change icon and colour"}
          onClick={() => setOpen((o) => !o)}
          className="min-h-9 rounded-full px-3 text-sm font-semibold text-success underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {open ? "Done" : "Change"}
        </button>
      </div>

      {open && (
        <div id={id} className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-1.5">
            <button
              type="button"
              role="radio"
              aria-checked={color === null}
              aria-label="No colour"
              title="No colour"
              onClick={() => onColorChange(null)}
              className={cn(OPTION, "h-9 w-9 rounded-full border bg-card text-muted-foreground", color === null && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
            >
              <Ban className="h-4 w-4" aria-hidden />
            </button>
            {HABIT_COLOR_KEYS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={HABIT_COLORS[c].label}
                title={HABIT_COLORS[c].label}
                onClick={() => onColorChange(c)}
                className={cn(OPTION, "h-9 w-9 rounded-full", HABIT_COLORS[c].swatch, color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
              >
                {color === c && <Check className="h-4 w-4 text-white" strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Icon" className="grid grid-cols-5 gap-1.5 min-[400px]:grid-cols-7">
            <button
              type="button"
              role="radio"
              aria-checked={icon === null}
              aria-label="No icon (show the first letter)"
              title="No icon"
              onClick={() => onIconChange(null)}
              className={cn(OPTION, "h-10 border text-sm font-semibold text-muted-foreground hover:bg-muted", icon === null && "border-foreground bg-muted text-foreground")}
            >
              {(name.trim()[0] ?? "A").toUpperCase()}
            </button>
            {HABIT_ICON_KEYS.map((k) => {
              const { Icon, label } = HABIT_ICONS[k];
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={icon === k}
                  aria-label={label}
                  title={label}
                  onClick={() => onIconChange(k)}
                  className={cn(OPTION, "h-10 border text-muted-foreground hover:bg-muted hover:text-foreground", icon === k && "border-foreground bg-muted text-foreground")}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
