import { INTL_LOCALE, TIME_ZONE, type Locale } from "@/i18n/config";

// Formatting numbers and dates for display. Data in the database is in UTC, and the UI shows Warsaw time.
// Formatters follow the interface language, so they are built per locale (and cached).

/** Amounts from the database are text (`numeric`), and a number is enough for display. */
const toNumber = (value: string | number) => (typeof value === "number" ? value : Number(value));

function createFormatters(locale: Locale) {
  const tag = INTL_LOCALE[locale];
  // `pl-PL` skips the thousands separator for four-digit numbers by default (1234,50), which breaks column alignment.
  const grouping = { useGrouping: "always" } as const;
  const pln = new Intl.NumberFormat(tag, { style: "currency", currency: "PLN", ...grouping });
  const plnSigned = new Intl.NumberFormat(tag, {
    style: "currency",
    currency: "PLN",
    signDisplay: "exceptZero",
    ...grouping,
  });
  const quantity = new Intl.NumberFormat(tag, { maximumFractionDigits: 6, ...grouping });
  const integer = new Intl.NumberFormat(tag, grouping);
  /** Unit price in the instrument's currency: at least 2 decimal places, up to 6 when the price needs them. */
  const price = new Intl.NumberFormat(tag, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
    ...grouping,
  });
  const percentSigned = new Intl.NumberFormat(tag, {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  });
  const shareFormat = new Intl.NumberFormat(tag, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const day = { day: "2-digit", month: "2-digit", year: "numeric" } as const;
  const date = new Intl.DateTimeFormat(tag, { timeZone: TIME_ZONE, ...day });
  const month = new Intl.DateTimeFormat(tag, {
    timeZone: TIME_ZONE,
    month: "2-digit",
    year: "numeric",
  });
  const dayMonth = new Intl.DateTimeFormat(tag, {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
  });
  const monthYear = new Intl.DateTimeFormat(tag, {
    timeZone: TIME_ZONE,
    month: "short",
    year: "2-digit",
  });
  const compact = new Intl.NumberFormat(tag, { notation: "compact", maximumFractionDigits: 1 });
  const dateTime = new Intl.DateTimeFormat(tag, {
    timeZone: TIME_ZONE,
    ...day,
    hour: "2-digit",
    minute: "2-digit",
  });

  return {
    formatPln: (value: string | number) => pln.format(toNumber(value)),
    formatSignedPln: (value: string | number) => plnSigned.format(toNumber(value)),
    formatPrice: (value: string | number, currency: string | null) =>
      currency ? `${price.format(toNumber(value))} ${currency}` : price.format(toNumber(value)),
    formatQuantity: (value: string | number) => quantity.format(toNumber(value)),
    formatInteger: (value: number) => integer.format(value),
    formatDate: (value: Date) => date.format(value),
    /** Month and year (`03.2023`), for the compact period column. */
    formatMonth: (value: Date) => month.format(value),
    /** Percent with a sign (`+23,19%`). The value is in percent (23.19), not a fraction. */
    formatSignedPercent: (value: number) => percentSigned.format(value / 100),
    /** Short axis label: day and month, or month and year when `withYear` (long ranges). */
    formatAxisDate: (value: Date, withYear: boolean) =>
      (withYear ? monthYear : dayMonth).format(value),
    /** Compact amount for chart axes (`12 tys.`, `1.2K`). */
    formatCompact: (value: number) => compact.format(value),
    formatDateTime: (value: Date) => dateTime.format(value),
    /** Share without a sign (`23,2%`). The value is in percent (23.2), not a fraction. */
    formatShare: (value: number) => shareFormat.format(value / 100),
  };
}

export type Formatters = ReturnType<typeof createFormatters>;

const cache = new Map<Locale, Formatters>();

export function getFormatters(locale: Locale): Formatters {
  let formatters = cache.get(locale);
  if (!formatters) {
    formatters = createFormatters(locale);
    cache.set(locale, formatters);
  }
  return formatters;
}
