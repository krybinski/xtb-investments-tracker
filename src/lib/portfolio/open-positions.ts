import { Decimal } from "decimal.js";
import { sum } from "@/lib/xtb/numbers";
import { percent } from "./metrics";
import type { InvestmentCycle } from "./types";

/** What is still held of one open investment: only the transactions that have not been sold. */
export type OpenPosition = {
  id: string;
  accountId: number;
  accountProduct: string;
  ticker: string;
  instrumentName: string;
  category: string;
  cycleIndex: number;
  cycleCount: number;
  invested: string;
  value: string;
  /** Unrealized: value − invested (no dividends, and nothing from the parts already sold). */
  profit: string;
  profitPercent: number | null;
};

export type OpenPositions = {
  /** Largest value first. */
  positions: OpenPosition[];
  total: Pick<OpenPosition, "invested" | "value" | "profit" | "profitPercent">;
};

function figures(invested: Decimal, value: Decimal, profit: Decimal) {
  return {
    invested: invested.toFixed(2),
    value: value.toFixed(2),
    profit: profit.toFixed(2),
    profitPercent: percent(profit, invested),
  };
}

export function buildOpenPositions(cycles: readonly InvestmentCycle[]): OpenPositions {
  const positions = cycles
    .filter((c) => c.status === "open")
    .map((c): OpenPosition => {
      const held = c.transactions.filter((t) => t.closedAt === null);
      return {
        id: c.id,
        accountId: c.accountId,
        accountProduct: c.accountProduct,
        ticker: c.ticker,
        instrumentName: c.instrumentName,
        category: c.category,
        cycleIndex: c.cycleIndex,
        cycleCount: c.cycleCount,
        ...figures(
          sum(held.map((t) => t.purchaseValue)),
          sum(held.map((t) => t.value)),
          sum(held.map((t) => t.profit)),
        ),
      };
    })
    .toSorted((a, b) => new Decimal(b.value).comparedTo(a.value) || a.id.localeCompare(b.id));

  return {
    positions,
    total: figures(
      sum(positions.map((p) => p.invested)),
      sum(positions.map((p) => p.value)),
      sum(positions.map((p) => p.profit)),
    ),
  };
}
