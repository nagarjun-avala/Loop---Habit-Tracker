"use client";

import * as React from "react";
import { Ban, Check } from "lucide-react";
import { HABIT_COLOR_KEYS, HABIT_COLORS, HABIT_ICON_KEYS, HABIT_ICONS, type HabitColor, type HabitIcon } from "@/lib/habit-look";
import { cn } from "@/lib/utils";
import { HabitBadge } from "./habit-badge";
import { tr } from "@/lib/i18n";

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
  const summary = [icon ? tr(HABIT_ICONS[icon].label) : tr("No icon"), color ? tr(HABIT_COLORS[color].label) : tr("No colour")].join(" · ");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <HabitBadge name={name || "?"} icon={icon} color={color} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{tr("Icon and colour")}</p>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-label={open ? tr("Done choosing icon and colour") : tr("Change icon and colour")}
          onClick={() => setOpen((o) => !o)}
          className="min-h-9 rounded-full px-3 text-sm font-semibold text-success underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {open ? tr("Done") : tr("Change")}
        </button>
      </div>

      {open && (
        <div id={id} className="flex flex-col gap-3">
          <div role="radiogroup" aria-label={tr("Colour")} className="flex flex-wrap gap-1.5">
            <button
              type="button"
              role="radio"
              aria-checked={color === null}
              aria-label={tr("No colour")}
              title={tr("No colour")}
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
                aria-label={tr(HABIT_COLORS[c].label)}
                title={tr(HABIT_COLORS[c].label)}
                onClick={() => onColorChange(c)}
                className={cn(OPTION, "h-9 w-9 rounded-full", HABIT_COLORS[c].swatch, color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
              >
                {color === c && <Check className="h-4 w-4 text-white" strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label={tr("Icon")} className="grid grid-cols-5 gap-1.5 min-[400px]:grid-cols-7">
            <button
              type="button"
              role="radio"
              aria-checked={icon === null}
              aria-label={tr("No icon (show the first letter)")}
              title={tr("No icon")}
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
                  aria-label={tr(label)}
                  title={tr(label)}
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
