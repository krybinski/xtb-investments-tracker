import { Decimal } from "decimal.js";
import { monthOf, yearOf } from "@/lib/dates";
import type { InstrumentRef } from "@/lib/domain";
import { sum, toMoney } from "@/lib/xtb/numbers";
import type { PortfolioDividend } from "./types";

/** Key of the figures over all years; the others are the year itself (`"2026"`). */
export const ALL_YEARS = "all";

export interface DividendYear {
  year: number;
  total: string;
  count: number;
  /** January to December. */
  months: string[];
}

export interface DividendPayer extends Omit<InstrumentRef, "ticker"> {
  /** `null` for a dividend XTB booked without a symbol. */
  ticker: string | null;
  total: string;
  count: number;
  /** Percent of the period's dividends. */
  share: number;
  lastPaidAt: Date;
}

export interface Dividends {
  total: string;
  count: number;
  /** Newest first, without gaps: a year with no payouts between two others is there with zeros. */
  years: DividendYear[];
  /** Who paid, largest first, per period: a year or `ALL_YEARS`. */
  payers: Record<string, DividendPayer[]>;
}

const total = (items: readonly PortfolioDividend[]) => sum(items.map((d) => d.amount));

function payersOf(items: readonly PortfolioDividend[]): DividendPayer[] {
  const byTicker = new Map<string | null, PortfolioDividend[]>();
  for (const item of items) {
    byTicker.set(item.ticker, [...(byTicker.get(item.ticker) ?? []), item]);
  }
  const periodTotal = total(items);
  return [...byTicker.entries()]
    .map(([ticker, paid]) => {
      const amount = total(paid);
      return {
        ticker,
        instrumentName: paid[0].instrumentName,
        category: paid[0].category,
        total: toMoney(amount),
        count: paid.length,
        share: periodTotal.gt(0)
          ? amount.div(periodTotal).times(100).toDecimalPlaces(1).toNumber()
          : 0,
        lastPaidAt: new Date(Math.max(...paid.map((d) => d.occurredAt.getTime()))),
      };
    })
    .toSorted(
      (a, b) =>
        new Decimal(b.total).comparedTo(a.total) || (a.ticker ?? "").localeCompare(b.ticker ?? ""),
    );
}

/** Dividends by year and month, and by the company that paid them. Amounts are the XTB operations (before tax). */
export function buildDividends(dividends: readonly PortfolioDividend[]): Dividends {
  const dated = dividends.map((d) => ({
    ...d,
    year: yearOf(d.occurredAt),
    month: monthOf(d.occurredAt),
  }));
  const numbers = dated.map((d) => d.year);
  const newest = Math.max(...numbers);
  const oldest = Math.min(...numbers);

  const years: DividendYear[] = [];
  const payers: Record<string, DividendPayer[]> = { [ALL_YEARS]: payersOf(dividends) };
  for (let year = newest; dated.length > 0 && year >= oldest; year--) {
    const inYear = dated.filter((d) => d.year === year);
    years.push({
      year,
      total: toMoney(total(inYear)),
      count: inYear.length,
      months: Array.from({ length: 12 }, (_, month) =>
        toMoney(total(inYear.filter((d) => d.month === month))),
      ),
    });
    payers[String(year)] = payersOf(inYear);
  }

  return { total: toMoney(total(dividends)), count: dividends.length, years, payers };
}
