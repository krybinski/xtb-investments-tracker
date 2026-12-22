import { Decimal } from "decimal.js";
import { toMoney } from "@/lib/xtb/numbers";
import type { OpenPositions } from "./open-positions";

export interface InstrumentShare {
  ticker: string;
  instrumentName: string;
  value: string;
  /** Unrounded percentage so even very small holdings contribute to the chart. */
  share: number;
}

/** One slice per ticker across all accounts, weighted by the current value of unsold lots. */
export function buildAllocation({ positions, total }: OpenPositions): InstrumentShare[] {
  const base = new Decimal(total.value);
  if (base.lte(0)) return [];

  const instruments = new Map<string, { instrumentName: string; value: Decimal }>();
  for (const { ticker, instrumentName, value } of positions) {
    const current = instruments.get(ticker);
    instruments.set(ticker, {
      instrumentName: current?.instrumentName || instrumentName,
      value: new Decimal(value).plus(current?.value ?? 0),
    });
  }

  return Array.from(instruments, ([ticker, { instrumentName, value }]) => ({
    ticker,
    instrumentName,
    value: toMoney(value),
    share: value.div(base).times(100).toNumber(),
  }))
    .filter((item) => item.share > 0)
    .toSorted((a, b) => b.share - a.share || a.ticker.localeCompare(b.ticker));
}
