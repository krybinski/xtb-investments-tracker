export const LOCALES = ["pl", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Polish until the user picks another language. */
export const DEFAULT_LOCALE: Locale = "pl";

/** The chosen language is kept in a cookie, so the server renders the page already translated. */
export const LOCALE_COOKIE = "xtb-tracker-locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Language tags passed to `Intl` for numbers and dates. */
export const INTL_LOCALE: Record<Locale, string> = { pl: "pl-PL", en: "en-GB" };

export const TIME_ZONE = "Europe/Warsaw";

export const isLocale = (value: unknown): value is Locale =>
  LOCALES.some((locale) => locale === value);

/** A stored value as a language: anything unknown means the default one. */
export const toLocale = (value: unknown): Locale => (isLocale(value) ? value : DEFAULT_LOCALE);
