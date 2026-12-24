"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { msgs, tr } from "@/lib/i18n";

const OPTIONS = msgs("Light", "Dark", "System");
type Option = (typeof OPTIONS)[number];

export function AppearanceSetting() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const value: Option = mounted && theme ? (OPTIONS.find((o) => o.toLowerCase() === theme) ?? "System") : "System";

  return (
    <SegmentedControl
      label={tr("Theme")}
      value={value}
      options={OPTIONS}
      onChange={(o) => setTheme(o.toLowerCase())}
      className="max-w-xs"
    />
  );
}
