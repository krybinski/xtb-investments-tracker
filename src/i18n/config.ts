export const LOCALES = ["pl", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Polish until the user picks another language. */
export const DEFAULT_LOCALE: Locale = "pl";

/** The chosen language is kept in the browser (localStorage), so the server cannot know it. */
export const LOCALE_STORAGE_KEY = "xtb-tracker:locale";

/** Language tags passed to `Intl` for numbers and dates. */
export const INTL_LOCALE: Record<Locale, string> = { pl: "pl-PL", en: "en-GB" };

export const TIME_ZONE = "Europe/Warsaw";

export const isLocale = (value: unknown): value is Locale =>
  LOCALES.some((locale) => locale === value);

export function readStoredLocale(): Locale | null {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Private mode or full storage: the choice just is not remembered.
  }
}
