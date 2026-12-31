"use client";

import * as React from "react";
import { LoadingScreen } from "@/components/layout/loading-screen";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { LANGUAGE_KEY, languageOf, languageOfBrowser, loadTexts, msgs, setLanguage, tr, type Language } from "@/lib/i18n";
import { resetMoneyMeta } from "@/lib/money";

interface LanguageContextValue {
  language: Language;
  /** The language is settled: nothing will be drawn again unless someone changes it. */
  ready: boolean;
  /** Signed out: use this language here, and give it to the account that signs in next. */
  pick: (next: Language) => void;
  /** Signed in: save it to the account, then switch. Throws when it can't be saved. */
  change: (next: Language) => Promise<void>;
}

const LanguageContext = React.createContext<LanguageContextValue | null>(null);

function deviceLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved) return languageOf(saved);
  } catch {
    /* private window: go by the browser */
  }
  return languageOfBrowser(navigator.language);
}

function remember(language: Language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    /* it still holds until the tab closes */
  }
}

/** The name of each page as it stands in the browser tab, after "Loop – " (the pages' own metadata is English). */
export const PAGE_TITLES = msgs(
  "Today", "Habits", "Habit history", "To-dos", "Money", "Goals", "Goal", "Analytics", "Weekly review", "Settings", "Log in", "Sign up",
  "Forgot password", "Reset password", "Verify email", "Confirm new email", "Unsubscribe", "Share a habit", "About", "Pricing", "Contact",
  "Terms", "Privacy", "Cancellation and refunds", "A calm habit tracker"
);
const PREFIX = "Loop – ";

/** Puts the tab's title in the language, each time a page sets its own. */
function useTranslatedTitle(language: Language) {
  React.useEffect(() => {
    const titles = new Map(PAGE_TITLES.map((t) => [PREFIX + tr(t), PREFIX + t]));
    const apply = () => {
      const page = PAGE_TITLES.find((t) => PREFIX + t === document.title);
      const next = page && PREFIX + tr(page);
      if (next && next !== document.title) document.title = next;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      watch.disconnect();
      document.title = titles.get(document.title) ?? document.title; // back to English for the next language to start from
    };
  }, [language]);
}

/**
 * Decides which language the app is in and draws it again when that changes. Signed in, the account's language wins, so every
 * device shows the same; signed out, it's what was last used here, or the browser's own.
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user, status, refreshUser } = useAuth();
  const [device, setDevice] = React.useState<Language | null>(null); // unknown until the page runs in a browser
  const [picked, setPicked] = React.useState<Language | null>(null);
  const [language, setShown] = React.useState<Language>("en");
  const [failed, setFailed] = React.useState<Language | null>(null);

  React.useEffect(() => setDevice(deviceLanguage()), []);

  const accountLanguage = user ? languageOf(user.language) : null;
  const wanted = picked ?? accountLanguage ?? device;

  React.useEffect(() => {
    if (!wanted) return;
    const ready = (shown: Language) => {
      document.documentElement.lang = shown;
      document.documentElement.removeAttribute("data-language-pending");
    };
    if (wanted === language) return ready(language);
    let cancelled = false;
    loadTexts(wanted).then(
      (texts) => {
        if (cancelled) return;
        setLanguage(wanted, texts);
        resetMoneyMeta(); // holds category names in the old language
        setShown(wanted);
      },
      () => {
        if (cancelled) return;
        setFailed(wanted); // no connection: stay in the language we have
        ready(language);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [wanted, language]);

  // the next visit, and the login page after signing out, start in the account's language
  React.useEffect(() => {
    if (!accountLanguage || picked) return;
    remember(accountLanguage);
    setDevice(accountLanguage);
  }, [accountLanguage, picked]);

  // picked on the login page, then signed in: it's now the account's language
  React.useEffect(() => {
    if (!picked || !accountLanguage) return;
    if (picked === accountLanguage) return setPicked(null);
    api.patch("/me", { language: picked }).then(refreshUser, () => undefined);
  }, [picked, accountLanguage, refreshUser]);

  useTranslatedTitle(language);

  const pick = React.useCallback((next: Language) => {
    remember(next);
    setDevice(next);
    setPicked(next);
  }, []);
  const change = React.useCallback(
    async (next: Language) => {
      await loadTexts(next); // fails here, before anything is saved, when there's no connection
      await api.patch("/me", { language: next });
      await refreshUser();
    },
    [refreshUser]
  );
  const settled = wanted === language || (wanted !== null && failed === wanted);
  const ready = settled && status !== "loading";
  const value = React.useMemo(() => ({ language, ready, pick, change }), [language, ready, pick, change]);

  const switching = !!user && !settled;
  return (
    <LanguageContext.Provider value={value}>
      {/* a new key draws everything again, so every text is looked up in the new language */}
      {switching ? <LoadingScreen /> : <React.Fragment key={language}>{children}</React.Fragment>}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = React.useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
