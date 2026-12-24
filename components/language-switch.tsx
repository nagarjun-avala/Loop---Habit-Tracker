"use client";

import { useLanguage } from "@/components/language-provider";
import { useAuth } from "@/lib/auth-context";
import { LANGUAGES, tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** English · हिन्दी · తెలుగు, for the pages before signing in. Signed in, the language is in Settings. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { language, pick } = useLanguage();
  const { user } = useAuth();
  if (user) return null;
  return (
    <div role="group" aria-label={tr("Language")} className={cn("flex justify-center gap-1 text-sm", className)}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={language === l.code}
          onClick={() => pick(l.code)}
          className={cn(
            "min-h-9 rounded-lg px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            language === l.code ? "bg-accent font-semibold text-accent-foreground" : "text-muted-foreground hover:text-foreground hover:underline"
          )}
        >
          {l.own}
        </button>
      ))}
    </div>
  );
}
