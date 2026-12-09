import { Decimal } from "decimal.js";

/** Liczba z komórki: liczba albo tekst liczbowy. Puste i nieliczbowe wartości dają `null`. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Kwota w PLN do 2 miejsc (np. -36.80999999999999 z Excela daje "-36.81"). */
export function toMoney(n: number): string {
  return new Decimal(n).toDecimalPlaces(2).toFixed(2);
}

/** Wolumen lub cena jednostkowa do 6 miejsc, bez zbędnych zer na końcu. */
export function toQuantity(n: number): string {
  return new Decimal(n).toDecimalPlaces(6).toFixed();
}

export function sum(values: readonly string[]): Decimal {
  return values.reduce((acc, v) => acc.plus(v), new Decimal(0));
}
