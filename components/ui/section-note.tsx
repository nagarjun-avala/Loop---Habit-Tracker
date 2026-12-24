import { Card } from "@/components/ui/card";
import { tr } from "@/lib/i18n";

/** A tab with nothing else to show: why, and what to do about it. */
export function SectionNote({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </Card>
  );
}

/** The same card when the section couldn't be loaded. */
export function SectionError({ title }: { title: string }) {
  return (
    <Card role="alert" className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-red-600 dark:text-red-400">{tr("Couldn’t load this. Check your connection and refresh.")}</p>
    </Card>
  );
}
