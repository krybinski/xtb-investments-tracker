import { Decimal } from "decimal.js";
import { CycleStatus, toCycleRef, type CycleRef } from "@/lib/domain";
import { sum, toMoney } from "@/lib/xtb/numbers";
import { percent } from "./metrics";
import type { InvestmentCycle } from "./types";

export interface Holding {
  invested: string;
  value: string;
  /** Unrealized: value − invested (no dividends, and nothing from the parts already sold). */
  profit: string;
  profitPercent: number | null;
}

/** What is still held of one open investment: only the transactions that have not been sold. */
export interface OpenPosition extends CycleRef, Holding {}

export interface OpenPositions {
  /** Largest value first. */
  positions: OpenPosition[];
  total: Holding;
}

function figures(invested: Decimal, value: Decimal, profit: Decimal): Holding {
  return {
    invested: toMoney(invested),
    value: toMoney(value),
    profit: toMoney(profit),
    profitPercent: percent(profit, invested),
  };
}

export function buildOpenPositions(cycles: readonly InvestmentCycle[]): OpenPositions {
  const positions = cycles
    .filter((c) => c.status === CycleStatus.Open)
    .map((c): OpenPosition => {
      const held = c.transactions.filter((t) => t.closedAt === null);
      return {
        ...toCycleRef(c),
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
