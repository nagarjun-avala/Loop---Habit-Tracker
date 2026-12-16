import { cn } from "@/lib/utils";

/** A grey block standing in for content that is still loading. Size and round it with classes. Hidden from screen readers. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("skeleton rounded-lg", className)} {...props} />;
}
