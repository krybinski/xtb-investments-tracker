import { Decimal } from "decimal.js";
import type { PositionInput } from "./types";

// The XTB file does not give the instrument's currency (positions have no “Currency” column), and prices are in that currency,
// while amounts (purchase, value, result) are already in PLN. So we infer the currency from the exchange suffix of the symbol,
// and for London (`.UK`), where quotes can be in USD, GBP and pence, from the PLN-per-price-unit rate.

const CURRENCY_BY_SUFFIX: Record<string, string> = {
  PL: "PLN",
  US: "USD",
  DE: "EUR",
  FR: "EUR",
  NL: "EUR",
  ES: "EUR",
  IT: "EUR",
  BE: "EUR",
  PT: "EUR",
  FI: "EUR",
  IE: "EUR",
  AT: "EUR",
  CH: "CHF",
  DK: "DKK",
  SE: "SEK",
  NO: "NOK",
  CZ: "CZK",
  HU: "HUF",
};

/** How many PLN one price unit costs: purchase cost / (volume × open price). `null` when it cannot be computed. */
export function impliedRate(
  position: Pick<PositionInput, "purchaseValue" | "volume" | "openPrice">,
) {
  const base = new Decimal(position.volume).times(position.openPrice);
  const purchase = new Decimal(position.purchaseValue);
  if (!base.gt(0) || !purchase.gt(0)) return null;
  return purchase.div(base).toNumber();
}

export function inferCurrency(ticker: string, rate: number | null): string | null {
  const dot = ticker.lastIndexOf(".");
  if (dot === -1) return null;
  const suffix = ticker.slice(dot + 1).toUpperCase();
  if (suffix === "UK") {
    if (rate === null) return null;
    if (rate < 0.2) return "GBX"; // pence: 1 GBX = 0.01 GBP, about 0.05 PLN
    return rate >= 4.5 ? "GBP" : "USD";
  }
  return CURRENCY_BY_SUFFIX[suffix] ?? null;
}

/** Instrument currency based on the first position for which the rate can be computed. */
export function inferInstrumentCurrency(
  ticker: string,
  positions: readonly Pick<PositionInput, "purchaseValue" | "volume" | "openPrice">[],
): string | null {
  for (const position of positions) {
    const rate = impliedRate(position);
    if (rate !== null) return inferCurrency(ticker, rate);
  }
  return inferCurrency(ticker, null);
}
