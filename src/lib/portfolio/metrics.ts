import { Decimal } from "decimal.js";
import { sum } from "@/lib/xtb/numbers";
import type { CashEvent, CycleMetrics, CycleTransaction, Kpis, PositionInput } from "./types";

const money = (d: Decimal) => d.toFixed(2);

/** Procent z dzielnika różnego od zera, inaczej `null`. */
export function percent(part: Decimal.Value, base: Decimal.Value): number | null {
  const divisor = new Decimal(base);
  if (divisor.isZero()) return null;
  return new Decimal(part).div(divisor).times(100).toDecimalPlaces(2).toNumber();
}

/** Wynik pozycji = wartość − koszt zakupu + koszty (np. prowizje). */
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
 * Metryki cyklu (PLAN.md, sekcja 7):
 * zysk = wartość − zainwestowano + dywidendy + opłaty, gdzie opłaty to prowizje wliczone w wynik pozycji
 * oraz opłaty z operacji gotówkowych (np. SEC fee). Procent liczymy od kwoty zainwestowanej.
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

/** Liczby jednego konta potrzebne do KPI. */
export type AccountFigures = {
  /** Σ wpłat i wypłat (przelewy między własnymi kontami są tu uwzględnione, a sumując konta się znoszą). */
  contributions: string;
  /** Σ wszystkich operacji gotówkowych. */
  cash: string;
  openValue: string;
  /** Σ operacji podatkowych (ujemne). Nie pokazujemy ich i nie wliczamy do wyniku. */
  taxes: string;
  interest: string;
  asOf: Date;
};

/**
 * KPI dla jednego konta albo sumy kont (PLAN.md, sekcja 7):
 * wartość = gotówka + pozycje otwarte, zysk = wartość − wpłaty (+ podatki dodane z powrotem).
 */
export function computeKpis(
  accounts: readonly AccountFigures[],
  cyclesProfit: Decimal.Value,
): Kpis {
  const contributions = sum(accounts.map((a) => a.contributions));
  const cash = sum(accounts.map((a) => a.cash));
  const openValue = sum(accounts.map((a) => a.openValue));
  const taxes = sum(accounts.map((a) => a.taxes));
  const interest = sum(accounts.map((a) => a.interest));

  const value = cash.plus(openValue);
  // Podatki są ujemne, więc ich odjęcie dodaje je z powrotem. Wartość portfela pozostaje stanem faktycznym.
  const profit = value.minus(contributions).minus(taxes);
  const cycles = new Decimal(cyclesProfit);
  const unallocated = profit.minus(cycles);

  const asOf = accounts.reduce<Date | null>(
    (oldest, a) => (oldest === null || a.asOf < oldest ? a.asOf : oldest),
    null,
  );

  return {
    contributions: money(contributions),
    cash: money(cash),
    openValue: money(openValue),
    value: money(value),
    profit: money(profit),
    profitPercent: contributions.gt(0) ? percent(profit, contributions) : null,
    asOf,
    cyclesProfit: money(cycles),
    unallocated: {
      total: money(unallocated),
      interest: money(interest),
      other: money(unallocated.minus(interest)),
    },
  };
}
