import { Droplet, ListChecks, ListTodo, type LucideIcon } from "lucide-react";
import { MoneyIcon } from "@/components/money/money-card";
import { MoodIcon } from "@/components/mood/mood-face";
import { SleepIcon } from "@/components/sleep/sleep-card";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ReviewArea = "habits" | "sleep" | "water" | "mood" | "tasks" | "money";

function Badge({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", className)}>
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </span>
  );
}

/** The same icon and colour each area has on Today. */
export function AreaIcon({ area }: { area: ReviewArea }) {
  if (area === "sleep") return <span className="shrink-0"><SleepIcon /></span>;
  if (area === "mood") return <MoodIcon />;
  if (area === "money") return <span className="shrink-0"><MoneyIcon /></span>;
  if (area === "water") return <Badge icon={Droplet} className="bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300" />;
  if (area === "tasks") return <Badge icon={ListTodo} className="bg-muted text-foreground" />;
  return <Badge icon={ListChecks} className="bg-accent text-success" />;
}

interface AreaCardProps {
  area: ReviewArea;
  title: string;
  line: string;
  className?: string;
  children?: React.ReactNode;
}

/** One area's own card: icon, name, a line that sums it up, then its details. */
export function AreaCard({ area, title, line, className, children }: AreaCardProps) {
  return (
    <Card role="region" aria-labelledby={`review-${area}`} className={cn("px-4 py-5 min-[360px]:px-5 md:px-7 md:py-6", className)}>
      <div className="flex items-center gap-3">
        <AreaIcon area={area} />
        <div className="min-w-0">
          <h2 id={`review-${area}`} className="text-xl font-semibold leading-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{line}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

/** Green for better, red for worse, plain when neither. */
export function Delta({ good, children }: { good: boolean | null; children: React.ReactNode }) {
  return <span className={cn("font-semibold", good === null ? "text-foreground" : good ? "text-success" : "text-red-700 dark:text-red-400")}>{children}</span>;
}
/** Whether a change is for the better; no change is neither. */
export const better = (delta: number) => (delta === 0 ? null : delta > 0);
