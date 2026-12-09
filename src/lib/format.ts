// Formatowanie liczb i dat do wyświetlania (pl-PL). Dane w bazie są w UTC, a UI pokazuje czas warszawski.

const TIME_ZONE = "Europe/Warsaw";

// `pl-PL` domyślnie pomija separator tysięcy przy liczbach czterocyfrowych (1234,50), co psuje wyrównanie kolumn.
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

/** Kwoty z bazy to tekst (`numeric`), a do wyświetlania wystarcza liczba. */
const toNumber = (value: string | number) => (typeof value === "number" ? value : Number(value));

export const formatPln = (value: string | number) => pln.format(toNumber(value));
export const formatSignedPln = (value: string | number) => plnSigned.format(toNumber(value));
/** Cena jednostkowa w walucie instrumentu: co najmniej 2 miejsca po przecinku, a do 6, gdy cena ich wymaga. */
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
/** Miesiąc i rok (`03.2023`), do zwięzłej kolumny „Okres”. */
export const formatMonth = (value: Date) => month.format(value);
/** Procent ze znakiem (`+23,19%`). Wartość jest w procentach (23.19), a nie ułamkiem. */
export const formatSignedPercent = (value: number) => percentSigned.format(value / 100);
export const formatDateTime = (value: Date) => dateTime.format(value);

/** Polska odmiana rzeczownika przy liczebniku: 1 rekord, 2-4 rekordy, 5+ rekordów (12-14 to „rekordów”). */
export function pluralPl(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n);
  if (abs === 1) return one;
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return few;
  return many;
}
