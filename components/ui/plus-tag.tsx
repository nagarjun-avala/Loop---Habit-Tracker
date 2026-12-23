import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

/** The small gold "Plus" label on things that come with Loop Plus. */
export function PlusTag({ className }: { className?: string }) {
  return <span className={cn("rounded-md bg-[#FBF1DC] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[#8A6416] dark:bg-[#3A2E14] dark:text-[#E9C77A]", className)}>{tr("Plus")}</span>;
}
