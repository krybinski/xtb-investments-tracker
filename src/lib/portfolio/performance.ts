import { Decimal } from "decimal.js";
import { yearOf } from "@/lib/dates";
import { toCycleRef, type CycleRef } from "@/lib/domain";
import { sum, toMoney } from "@/lib/xtb/numbers";
import type { InvestmentCycle } from "./types";

/** Number of investments in each list of the ranking. */
export const RANKING_SIZE = 5;

/** The part of a cycle the ranking needs (the whole cycle with its transactions is not sent to the browser). */
export interface RankedCycle extends CycleRef {
  profit: string;
  profitPercent: number | null;
}

export interface YearResult {
  year: number;
  /** Result of transactions closed in that year (commissions included). */
  trades: string;
  dividends: string;
  /** Fees from cash operations (negative). */
  fees: string;
  total: string;
}

export interface Performance {
  best: RankedCycle[];
  worst: RankedCycle[];
  /** Newest year first. */
  years: YearResult[];
  /** Result of the positions that are still open (not yet realized). */
  unrealized: string;
}

const toRanked = (c: InvestmentCycle): RankedCycle => ({
  ...toCycleRef(c),
  profit: c.metrics.profit,
  profitPercent: c.metrics.profitPercent,
});

/**
 * Ranking of the best and worst investment cycles by profit (PLN), and the result by calendar year:
 * a transaction counts in the year it was closed, a dividend or fee in the year it was booked. Positions that
 * are still open are reported separately as unrealized, because their result is not final.
 * Year results plus `unrealized` add up to the sum of all cycle profits.
 */
export function buildPerformance(cycles: readonly InvestmentCycle[]): Performance {
  const byProfit = cycles.toSorted(
    (a, b) =>
      new Decimal(b.metrics.profit).comparedTo(a.metrics.profit) || a.id.localeCompare(b.id),
  );
  const best = byProfit.filter((c) => new Decimal(c.metrics.profit).gt(0)).slice(0, RANKING_SIZE);
  const worst = byProfit
    .filter((c) => new Decimal(c.metrics.profit).lt(0))
    .toReversed()
    .slice(0, RANKING_SIZE);

  const trades = new Map<number, string[]>();
  const dividends = new Map<number, string[]>();
  const fees = new Map<number, string[]>();
  const open: string[] = [];
  const add = (map: Map<number, string[]>, year: number, amount: string) =>
    map.set(year, [...(map.get(year) ?? []), amount]);

  for (const cycle of cycles) {
    for (const tx of cycle.transactions) {
      if (tx.closedAt) add(trades, yearOf(tx.closedAt), tx.profit);
      else open.push(tx.profit);
    }
    for (const d of cycle.dividends) add(dividends, yearOf(d.occurredAt), d.amount);
    for (const f of cycle.fees) add(fees, yearOf(f.occurredAt), f.amount);
  }

  const yearNumbers = new Set([...trades.keys(), ...dividends.keys(), ...fees.keys()]);
  const years = [...yearNumbers]
    .toSorted((a, b) => b - a)
    .map((year): YearResult => {
      const t = sum(trades.get(year) ?? []);
      const d = sum(dividends.get(year) ?? []);
      const f = sum(fees.get(year) ?? []);
      return {
        year,
        trades: toMoney(t),
        dividends: toMoney(d),
        fees: toMoney(f),
        total: toMoney(t.plus(d).plus(f)),
      };
    });

  return {
    best: best.map(toRanked),
    worst: worst.map(toRanked),
    years,
    unrealized: toMoney(sum(open)),
  };
}
