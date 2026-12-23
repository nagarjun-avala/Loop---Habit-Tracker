import { cn } from "@/lib/utils";

const TONES = [
  "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-100",
  "bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100",
  "bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100",
  "bg-pink-100 text-pink-900 dark:bg-pink-900 dark:text-pink-100",
  "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
];
const SIZES = { sm: "h-5 w-5 text-[11px]", md: "h-6 w-6 text-xs", xl: "h-16 w-16 text-3xl" };

/** The first letter of someone's name on a colour. The same name always gets the same colour. Decorative: the name sits next to it. */
export function FriendAvatar({ name, size = "md", you, className }: { name: string; size?: keyof typeof SIZES; you?: boolean; className?: string }) {
  const letters = [...name.trim()];
  const tone = TONES[letters.reduce((n, c) => n + (c.codePointAt(0) ?? 0), 0) % TONES.length];
  return (
    <span aria-hidden className={cn("flex shrink-0 select-none items-center justify-center rounded-full font-semibold", SIZES[size], you ? "bg-primary text-primary-foreground" : tone, className)}>
      {(letters[0] ?? "?").toUpperCase()}
    </span>
  );
}
