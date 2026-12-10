import { Decimal } from "decimal.js";
import { sum } from "@/lib/xtb/numbers";
import { computeXirr, type ExternalFlow } from "./xirr";
import type { CashEvent, CycleMetrics, CycleTransaction, Kpis, PositionInput } from "./types";

const money = (d: Decimal) => d.toFixed(2);

/** Percent of a non-zero divisor, otherwise `null`. */
export function percent(part: Decimal.Value, base: Decimal.Value): number | null {
  const divisor = new Decimal(base);
  if (divisor.isZero()) return null;
  // `+ 0` turns −0 (a tiny loss rounded to nothing) into 0.
  return new Decimal(part).div(divisor).times(100).toDecimalPlaces(2).toNumber() + 0;
}

/** Position result = value − purchase cost + costs (e.g. commissions). */
export function toTransaction(position: PositionInput): CycleTransaction {
  const profit = new Decimal(position.value).minus(position.purchaseValue).plus(position.costs);
  return {
    positionId: position.positionId,
    openedAt: position.openedAt,
    closedAt: position.closedAt,
    volume: position.volume,
    openPrice: position.openPrice,
    closePrice: position.closePrice,
    purchaseValue: position.purchaseValue,
    value: position.value,
    costs: position.costs,
    profit: money(profit),
    profitPercent: percent(profit, position.purchaseValue),
  };
}

/**
 * Cycle metrics (PLAN.md, section 7):
 * profit = value − invested + dividends + fees, where fees are the commissions included in the position result
 * plus fees from cash operations (e.g. SEC fee). The percentage is computed on the invested amount.
 */
export function computeCycleMetrics(
  transactions: readonly CycleTransaction[],
  dividends: readonly CashEvent[],
  fees: readonly CashEvent[],
): CycleMetrics {
  const invested = sum(transactions.map((t) => t.purchaseValue));
  const value = sum(transactions.map((t) => t.value));
  const dividendTotal = sum(dividends.map((d) => d.amount));
  const feeTotal = sum(transactions.map((t) => t.costs)).plus(sum(fees.map((f) => f.amount)));
  const profit = value.minus(invested).plus(dividendTotal).plus(feeTotal);
  return {
    transactionCount: transactions.length,
    invested: money(invested),
    value: money(value),
    dividends: money(dividendTotal),
    fees: money(feeTotal),
    profit: money(profit),
    profitPercent: percent(profit, invested),
  };
}

/** One account's figures needed for the KPIs. */
export type AccountFigures = {
  /** Σ deposits and withdrawals (transfers between own accounts are included here and cancel out when accounts are summed). */
  contributions: string;
  /** Σ all cash operations. */
  cash: string;
  openValue: string;
  /** Σ tax operations (negative). We do not show them and do not include them in the result. */
  taxes: string;
  interest: string;
  asOf: Date;
};

/**
 * KPIs for one account or the sum of accounts (PLAN.md, section 7):
 * value = cash + open positions, profit = value − deposits (+ taxes added back).
 */
export function computeKpis(
  accounts: readonly AccountFigures[],
  cyclesProfit: Decimal.Value,
  flows: readonly ExternalFlow[] = [],
): Kpis {
  const contributions = sum(accounts.map((a) => a.contributions));
  const cash = sum(accounts.map((a) => a.cash));
  const openValue = sum(accounts.map((a) => a.openValue));
  const taxes = sum(accounts.map((a) => a.taxes));
  const interest = sum(accounts.map((a) => a.interest));

  const value = cash.plus(openValue);
  // Taxes are negative, so subtracting them adds them back. The portfolio value remains the actual state.
  const profit = value.minus(contributions).minus(taxes);
  const cycles = new Decimal(cyclesProfit);
  const unallocated = profit.minus(cycles);

  const asOf = accounts.reduce<Date | null>(
    (oldest, a) => (oldest === null || a.asOf < oldest ? a.asOf : oldest),
    null,
  );

  // The money-weighted return is measured to the newest valuation, with taxes added back like in the profit.
  const valuedAt = accounts.reduce<Date | null>(
    (newest, a) => (newest === null || a.asOf > newest ? a.asOf : newest),
    null,
  );
  const xirr =
    valuedAt === null || !contributions.gt(0)
      ? null
      : computeXirr(flows, value.minus(taxes), valuedAt);

  return {
    contributions: money(contributions),
    cash: money(cash),
    openValue: money(openValue),
    value: money(value),
    profit: money(profit),
    profitPercent: contributions.gt(0) ? percent(profit, contributions) : null,
    xirr,
    asOf,
    cyclesProfit: money(cycles),
    unallocated: {
      total: money(unallocated),
      interest: money(interest),
      other: money(unallocated.minus(interest)),
      closedAccounts: [],
    },
  };
}
