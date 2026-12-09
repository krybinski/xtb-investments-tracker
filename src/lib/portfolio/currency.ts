import { Decimal } from "decimal.js";
import type { PositionInput } from "./types";

// Plik XTB nie podaje waluty instrumentu (kolumny „Currency” nie ma przy pozycjach), a ceny są w tej walucie,
// podczas gdy kwoty (zakup, wartość, wynik) są już w PLN. Walutę wnioskujemy więc z końcówki symbolu giełdy,
// a dla Londynu (`.UK`), gdzie notowania bywają w USD, GBP i pensach, z przelicznika PLN na jednostkę ceny.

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

/** Ile PLN kosztuje jednostka ceny: koszt zakupu / (wolumen × cena otwarcia). `null`, gdy nie da się policzyć. */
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
    if (rate < 0.2) return "GBX"; // pensy: 1 GBX = 0,01 GBP, czyli około 0,05 PLN
    return rate >= 4.5 ? "GBP" : "USD";
  }
  return CURRENCY_BY_SUFFIX[suffix] ?? null;
}

/** Waluta instrumentu na podstawie pierwszej pozycji, dla której da się policzyć przelicznik. */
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
