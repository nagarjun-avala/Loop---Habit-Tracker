"use client";

import { Button } from "@/components/ui/button";
import { useBreaks } from "@/lib/use-breaks";
import { tr } from "@/lib/i18n";
import { BreakDialog } from "./break-dialog";

/** "Take a break", beside "Add habit". */
export function TakeBreakButton() {
  const { breaks, changed } = useBreaks();
  return <BreakDialog breaks={breaks} onSaved={changed} trigger={<Button variant="outline">{tr("Take a break")}</Button>} />;
}
