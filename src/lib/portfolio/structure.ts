import { Decimal } from "decimal.js";
import { instrumentKind } from "./instrument";
import type { InvestmentCycle } from "./types";

/** How many instruments are listed one by one; the rest is grouped into “others”. */
export const STRUCTURE_INSTRUMENTS = 10;

export type AssetClass = "stock" | "etf" | "other" | "cash";

export type InstrumentSlice = {
  ticker: string;
  instrumentName: string;
  category: string;
  value: string;
  /** Percent of the portfolio value. */
  share: number;
};

export type ClassSlice = { assetClass: AssetClass; value: string; share: number };

export type Structure = {
  /** Value the shares are computed from: open positions plus positive cash. */
  total: string;
  classes: ClassSlice[];
  /** Largest first, at most `STRUCTURE_INSTRUMENTS`. */
  instruments: InstrumentSlice[];
  /** What is left after the listed instruments (and cash, which is in `classes`). */
  others: { count: number; value: string; share: number } | null;
  cash: string;
};

const share = (part: Decimal, total: Decimal) =>
  total.gt(0) ? part.div(total).times(100).toDecimalPlaces(2).toNumber() : 0;

/**
 * Structure of the current portfolio: the open positions (current value) by instrument and by asset class,
 * plus cash as a class of its own. Shares are of the portfolio value (open positions + cash); negative cash
 * (a margin) is not a holding, so it is left out. `null` when nothing is held.
 */
export function buildStructure(
  cycles: readonly InvestmentCycle[],
  cash: Decimal.Value,
): Structure | null {
  const byTicker = new Map<string, { name: string; category: string; value: Decimal }>();
  for (const cycle of cycles) {
    for (const tx of cycle.transactions) {
      if (tx.closedAt) continue;
      const entry = byTicker.get(cycle.ticker) ?? {
        name: cycle.instrumentName,
        category: cycle.category,
        value: new Decimal(0),
      };
      entry.value = entry.value.plus(tx.value);
      byTicker.set(cycle.ticker, entry);
    }
  }

  const holdings = [...byTicker.entries()]
    .map(([ticker, e]) => ({ ticker, ...e }))
    .filter((h) => h.value.gt(0))
    .toSorted((a, b) => b.value.comparedTo(a.value) || a.ticker.localeCompare(b.ticker));
  const cashValue = Decimal.max(new Decimal(cash), 0);
  const openTotal = holdings.reduce((acc, h) => acc.plus(h.value), new Decimal(0));
  const total = openTotal.plus(cashValue);
  if (!total.gt(0)) return null;

  const classTotals = new Map<AssetClass, Decimal>();
  for (const h of holdings) {
    const kind = instrumentKind(h.category);
    classTotals.set(kind, (classTotals.get(kind) ?? new Decimal(0)).plus(h.value));
  }
  if (cashValue.gt(0)) classTotals.set("cash", cashValue);
  const classes = [...classTotals.entries()]
    .map(([assetClass, value]) => ({
      assetClass,
      value: value.toFixed(2),
      share: share(value, total),
    }))
    .toSorted((a, b) => b.share - a.share);

  const listed = holdings.slice(0, STRUCTURE_INSTRUMENTS);
  const rest = holdings.slice(STRUCTURE_INSTRUMENTS);
  const restValue = rest.reduce((acc, h) => acc.plus(h.value), new Decimal(0));

  return {
    total: total.toFixed(2),
    classes,
    instruments: listed.map((h) => ({
      ticker: h.ticker,
      instrumentName: h.name,
      category: h.category,
      value: h.value.toFixed(2),
      share: share(h.value, total),
    })),
    others:
      rest.length > 0
        ? { count: rest.length, value: restValue.toFixed(2), share: share(restValue, total) }
        : null,
    cash: cashValue.toFixed(2),
  };
}
