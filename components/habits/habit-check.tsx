"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface HabitCheckProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function HabitCheck({ checked, label, onToggle }: HabitCheckProps) {
  // Pressing the check box while typing an amount saves that amount first, which can tick or untick the habit before the
  // click lands. The click then has nothing left to do: toggling again would undo what was just typed.
  const pressedAt = React.useRef<boolean | null>(null);
  const click = (e: React.MouseEvent) => {
    const byKeyboard = e.detail === 0;
    if (byKeyboard || pressedAt.current === null || pressedAt.current === checked) onToggle();
    pressedAt.current = null;
  };

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onPointerDown={() => (pressedAt.current = checked)}
      onClick={click}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          "flex h-[30px] w-[30px] items-center justify-center rounded-full transition-colors",
          checked ? "bg-primary" : "border-2 border-check bg-card"
        )}
      >
        {checked && <Check className="h-4 w-4 text-primary-foreground" strokeWidth={3.5} aria-hidden />}
      </span>
    </button>
  );
}
