import { Card } from "@/components/ui/card";
import { ProgressRing } from "./progress-ring";
import { currentLanguage, tr } from "@/lib/i18n";

interface DailyProgressCardProps {
  done: number;
  total: number;
  nextUp?: { name: string; time?: string | null };
  /** Looking at an earlier day rather than today */
  past?: boolean;
}

export function DailyProgressCard({ done, total, nextUp, past }: DailyProgressCardProps) {
  const remaining = total - done;
  const nextName = currentLanguage() === "en" ? nextUp?.name.toLowerCase() ?? "" : nextUp?.name ?? "";
  const message = total === 0
    ? past ? tr("Nothing was expected this day.") : tr("Nothing is scheduled today. Enjoy the rest.")
    : past
    ? remaining === 0 ? tr("Everything was done this day.") : tr("{n} not done this day.", { n: remaining })
    : remaining === 0 ? tr("All done for today. Nice work.") : [tr("{n} to go.", { n: remaining }), nextUp && (nextUp.time ? tr("Next up: {name} at {time}.", { name: nextName, time: nextUp.time }) : tr("Next up: {name}.", { name: nextName }))].filter(Boolean).join(" ");

  return (
    <Card className="flex flex-col items-center gap-3">
      <ProgressRing done={done} total={total} />
      <p className="text-center text-sm text-muted-foreground">{message}</p>
    </Card>
  );
}
