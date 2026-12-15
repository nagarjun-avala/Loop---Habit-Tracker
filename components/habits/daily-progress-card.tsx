import { Card } from "@/components/ui/card";
import { ProgressRing } from "./progress-ring";

interface DailyProgressCardProps {
  done: number;
  total: number;
  nextUp?: { name: string; time?: string | null };
  /** Looking at an earlier day rather than today */
  past?: boolean;
}

export function DailyProgressCard({ done, total, nextUp, past }: DailyProgressCardProps) {
  const remaining = total - done;
  const message = total === 0
    ? past ? "Nothing was expected this day." : "Nothing is scheduled today. Enjoy the rest."
    : past
    ? remaining === 0 ? "Everything was done this day." : `${remaining} not done this day.`
    : remaining === 0 ? "All done for today. Nice work." : `${remaining} to go.${nextUp ? ` Next up: ${nextUp.name.toLowerCase()}${nextUp.time ? ` at ${nextUp.time}` : ""}.` : ""}`;

  return (
    <Card className="flex flex-col items-center gap-3">
      <ProgressRing done={done} total={total} />
      <p className="text-center text-sm text-muted-foreground">{message}</p>
    </Card>
  );
}
