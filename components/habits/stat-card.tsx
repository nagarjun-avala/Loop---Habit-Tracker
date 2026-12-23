import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

interface StatCardProps {
  label: string;
  value: string;
  caption: string;
  tone?: "default" | "highlight";
  /** The number is still on its way: show a placeholder in its place (and the caption's). */
  loading?: boolean;
}

// Smaller on phones so four of them fit as a 2x2 grid instead of four screens-worth of tall blocks.
export function StatCard({ label, value, caption, tone = "default", loading }: StatCardProps) {
  const hi = tone === "highlight";
  return (
    <Card className={cn("p-4 md:p-6", hi && "border-accent-border bg-accent")}>
      <p className={cn(hi ? "text-sm font-semibold md:text-[15px]" : "text-sm text-muted-foreground")}>{label}</p>
      {loading ? (
        <div aria-busy="true">
          <span className="sr-only">{tr("Loading")}</span>
          <Skeleton className={cn("my-2 h-8 w-20 md:my-2.5 md:h-11 md:w-28", hi && "bg-accent-border")} />
          <Skeleton className={cn("h-3.5 w-32 max-w-full", hi && "bg-accent-border")} />
        </div>
      ) : (
        <>
          <p className={cn("my-1 font-display font-bold leading-tight md:my-1.5", hi ? "text-3xl md:text-4xl" : "text-3xl text-success md:text-[44px]")}>{value}</p>
          <p className={cn("text-xs md:text-sm", hi ? "text-accent-foreground" : "text-muted-foreground")}>{caption}</p>
        </>
      )}
    </Card>
  );
}
