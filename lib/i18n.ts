// Languages: English, Hindi and Telugu.
//
// English text stays in the code and is also the key: tr("Add habit") looks up "Add habit" in messages/<language>.json, and
// shows the English when there is no translation. Write whole sentences with {placeholders}, never pieces joined together:
// other languages put the words in another order. `npm run i18n:check` (also run in CI) lists texts with no translation.
//
//   tr("{done} of {total} done", { done, total })
//   trn(n, "{n} day", "{n} days")                      depends on a number
//   trSpan(days, "the year before", "the {days} days before")   an analytics range
//   trx("Read our <a>terms</a>", { a: (s) => <a>{s}</a> })   has a link or bold part (lib/i18n-rich.tsx)
//   const COLOURS = msgs("Red", "Blue")                  marks texts defined outside a component; call tr(...) where they show
//
// When one English word needs two translations, add what it is about after ##: tr("Light##exercise") shows "Light".
//
// The language lives in this module, like the formats in lib/format.ts, so plain helpers can use it too. It is set before the
// app renders (components/language-provider.tsx). Pages are always built in English; the browser puts the language in.

export const LANGUAGES = [
  { code: "en", name: "English", own: "English" },
  { code: "hi", name: "Hindi", own: "हिन्दी" },
  { code: "te", name: "Telugu", own: "తెలుగు" },
] as const;
export type Language = (typeof LANGUAGES)[number]["code"];
export type Catalogue = Record<string, string | string[]>;
export type Vars = Record<string, string | number>;

/** Where this device remembers the language, for the pages before signing in. Also read by the script in app/layout.tsx. */
export const LANGUAGE_KEY = "loop-language";

const isLanguage = (v: unknown): v is Language => LANGUAGES.some((l) => l.code === v);
export const languageOf = (v: unknown): Language => (isLanguage(v) ? v : "en");
/** The language for a browser that has not chosen one: Hindi or Telugu if that is its first language, else English. */
export const languageOfBrowser = (tag: string | undefined): Language => languageOf(tag?.toLowerCase().split("-")[0]);

let language: Language = "en";
let catalogue: Catalogue | null = null;

export const currentLanguage = () => language;

const LOADERS: Record<Exclude<Language, "en">, () => Promise<{ default: Catalogue }>> = {
  hi: () => import("@/messages/hi.json"),
  te: () => import("@/messages/te.json"),
};

/** Fetches a language's texts (English has none: they are in the code). */
export const loadTexts = async (of: Language): Promise<Catalogue | null> => (of === "en" ? null : (await LOADERS[of]()).default);

/** Switches the language for everything rendered from now on. Only LanguageProvider calls this, and then draws the app again. */
export function setLanguage(next: Language, texts: Catalogue | null) {
  language = next;
  catalogue = texts;
}

/** Puts the values in. Telugu units end in a full stop ("8 గం."), so one at the end of a sentence doesn't get a second. */
export const fill = (text: string, vars?: Vars) =>
  vars
    ? text.replace(/\{(\w+)\}(\.?)/g, (whole, k: string, stop: string) => {
        if (!(k in vars)) return whole;
        const value = String(vars[k]);
        return language === "te" && value.endsWith(".") ? value : value + stop;
      })
    : text;

/** The text in the current language, with {placeholders} filled in. */
export function tr(text: string, vars?: Vars): string {
  const found = catalogue?.[text];
  return fill(typeof found === "string" ? found : text.split("##")[0]!, vars);
}

/** A text that depends on a number: trn(3, "{n} day", "{n} days"). {n} is the number. */
export function trn(n: number, one: string, other: string, vars?: Vars): string {
  const found = catalogue?.[`${one}|${other}`];
  const all = { n, ...vars };
  if (!Array.isArray(found)) return fill(n === 1 ? one : other, all);
  return fill((new Intl.PluralRules(language).select(n) === "one" ? found[0] : found[1]) ?? other, all);
}

/** A text about an analytics range, the longest being a year: trSpan(days, "the year before", "the {days} days before"). */
export const trSpan = (days: number, year: string, other: string, vars?: Vars): string => (days === 365 ? tr(year, vars) : tr(other, { days, ...vars }));

/** "3 days", "1 week": for streaks and totals whose unit comes from the server. */
export function countOf(n: number, unit: string): string {
  switch (unit) {
    case "day": return trn(n, "{n} day", "{n} days");
    case "week": return trn(n, "{n} week", "{n} weeks");
    case "month": return trn(n, "{n} month", "{n} months");
    case "year": return trn(n, "{n} year", "{n} years");
    case "time": return trn(n, "{n} time", "{n} times");
    case "check-in": return trn(n, "{n} check-in", "{n} check-ins");
    case "clean day": return trn(n, "{n} clean day", "{n} clean days");
    default: return `${n} ${unit}${n === 1 ? "" : "s"}`;
  }
}

/** A label used inside a sentence: "Not done yet" → "not done yet". Only English has capitals. */
export const midSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** Marks a text for translation where it is defined, without translating it yet. */
export const msg = <const T extends string>(text: T): T => text;
export const msgs = <const T extends readonly string[]>(...texts: T): T => texts;
