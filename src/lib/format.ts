// Formatting numbers and dates for display (pl-PL). Data in the database is in UTC, and the UI shows Warsaw time.

const TIME_ZONE = "Europe/Warsaw";

// `pl-PL` skips the thousands separator for four-digit numbers by default (1234,50), which breaks column alignment.
const pln = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
  useGrouping: "always",
});
const plnSigned = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
  useGrouping: "always",
  signDisplay: "exceptZero",
});
const quantity = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 6,
  useGrouping: "always",
});
const integer = new Intl.NumberFormat("pl-PL", { useGrouping: "always" });
const date = new Intl.DateTimeFormat("pl-PL", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const month = new Intl.DateTimeFormat("pl-PL", {
  timeZone: TIME_ZONE,
  month: "2-digit",
  year: "numeric",
});
const percentSigned = new Intl.NumberFormat("pl-PL", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const dateTime = new Intl.DateTimeFormat("pl-PL", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Amounts from the database are text (`numeric`), and a number is enough for display. */
const toNumber = (value: string | number) => (typeof value === "number" ? value : Number(value));

export const formatPln = (value: string | number) => pln.format(toNumber(value));
export const formatSignedPln = (value: string | number) => plnSigned.format(toNumber(value));
/** Unit price in the instrument's currency: at least 2 decimal places, up to 6 when the price needs them. */
const price = new Intl.NumberFormat("pl-PL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
  useGrouping: "always",
});
export const formatPrice = (value: string | number, currency: string | null) =>
  currency ? `${price.format(toNumber(value))} ${currency}` : price.format(toNumber(value));
export const formatQuantity = (value: string | number) => quantity.format(toNumber(value));
export const formatInteger = (value: number) => integer.format(value);
export const formatDate = (value: Date) => date.format(value);
/** Month and year (`03.2023`), for the compact “Okres” column. */
export const formatMonth = (value: Date) => month.format(value);
/** Percent with a sign (`+23,19%`). The value is in percent (23.19), not a fraction. */
export const formatSignedPercent = (value: number) => percentSigned.format(value / 100);
export const formatDateTime = (value: Date) => dateTime.format(value);

/** Polish noun inflection after a numeral: 1 rekord, 2-4 rekordy, 5+ rekordów (12-14 take “rekordów”). */
export function pluralPl(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n);
  if (abs === 1) return one;
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return few;
  return many;
}
