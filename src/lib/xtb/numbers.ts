import { Decimal } from "decimal.js";

// Plain decimal or scientific notation only: `Number()` would also accept "0x10" or "Infinity".
const NUMERIC_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** Number from a cell: a number or numeric text. Empty and non-numeric values give `null`. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!NUMERIC_TEXT.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Amount in PLN to 2 places (e.g. Excel's -36.80999999999999 gives "-36.81"). */
export function toMoney(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(2).toFixed(2);
}

/** Volume or unit price to 6 places, without needless trailing zeros. */
export function toQuantity(n: number): string {
  return new Decimal(n).toDecimalPlaces(6).toFixed();
}

export function sum(values: readonly string[]): Decimal {
  return values.reduce((acc, v) => acc.plus(v), new Decimal(0));
}
