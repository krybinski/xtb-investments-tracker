import type { CashOperationKind } from "@/lib/xtb/types";
import type { PortfolioHistory } from "./history";
import type { ExternalFlow } from "./xirr";

// The calculation result goes into the cache ("use cache"), so it contains only serializable types:
// amounts as text (2 decimal places), percentages as numbers, dates as Date.

// ---- Input data (pure logic does not touch the database) ---------------------------------------

/** One position: a closing (a row from `closed_positions`) or an open position from the latest snapshot. */
export type PositionInput = {
  accountId: number;
  accountProduct: string;
  positionId: string;
  ticker: string;
  instrumentName: string;
  category: string;
  openedAt: Date;
  /** `null` for an open position. */
  closedAt: Date | null;
  volume: string;
  /** Open price per unit in the instrument's currency (not PLN). */
  openPrice: string;
  /** Close price (closed) or current price (open), also in the instrument's currency. */
  closePrice: string;
  /** Purchase cost: `purchase_value` (closed) or `value − net_profit` (open). */
  purchaseValue: string;
  /** Sale value (closed) or current value (open). */
  value: string;
  /** Costs included in the result, e.g. commissions: `profit_loss − (sale_value − purchase_value)`. 0 for open ones. */
  costs: string;
};

/** A dividend or fee from cash operations, assigned to a cycle by ticker. */
export type CashEventInput = {
  accountId: number;
  ticker: string | null;
  occurredAt: Date;
  kind: "dividend" | "fee";
  amount: string;
};

export type AccountInput = {
  id: number;
  product: string;
  accountNo: string;
  /** Valuation moment from the account's latest approved import. */
  exportedAt: Date;
  /** `open_value` from that import (the value of open positions). */
  openValue: string;
};

export type CashSumInput = { accountId: number; kind: CashOperationKind; total: string };

/** Cash operations of one account on one day (Warsaw time), summed in the database. */
export type CashDailyInput = {
  accountId: number;
  /** `YYYY-MM-DD`. */
  day: string;
  /** Deposits and withdrawals. */
  contributions: string;
  /** All cash operations. */
  cash: string;
  /** Tax operations (negative). */
  taxes: string;
};

/** A transfer between the main account and IKE/IKZE, as recorded on one of them. */
export type TransferInput = {
  accountId: number;
  occurredAt: Date;
  rawType: string;
  amount: string;
};

export type PortfolioInput = {
  accounts: AccountInput[];
  /** Cash operation sums by kind (aggregated in the database). */
  sums: CashSumInput[];
  /** Per-day cash operation sums (for the history chart). */
  cashDaily: CashDailyInput[];
  events: CashEventInput[];
  /** Every deposit and withdrawal (for the money-weighted return). */
  flows: (ExternalFlow & { accountId: number })[];
  transfers: TransferInput[];
  positions: PositionInput[];
};

// ---- Result ------------------------------------------------------------------------------------

export type CashEvent = { occurredAt: Date; amount: string };

export type CycleTransaction = {
  positionId: string;
  openedAt: Date;
  closedAt: Date | null;
  volume: string;
  /** Buy price per unit in the instrument's currency. */
  openPrice: string;
  /** Sell price per unit, and for an open position (`closedAt === null`) the current price. */
  closePrice: string;
  purchaseValue: string;
  value: string;
  costs: string;
  profit: string;
  /** `null` when the purchase cost is 0. */
  profitPercent: number | null;
};

export type CycleMetrics = {
  transactionCount: number;
  invested: string;
  value: string;
  dividends: string;
  /** Commissions included in the position result and fees from cash operations (negative). */
  fees: string;
  profit: string;
  /** `null` when nothing was invested (e.g. a spinoff only). */
  profitPercent: number | null;
};

export type InvestmentCycle = {
  /** `account:ticker:cycle number`, stable across refreshes. */
  id: string;
  accountId: number;
  accountProduct: string;
  ticker: string;
  instrumentName: string;
  category: string;
  /** Currency of the instrument's prices (e.g. USD). The XTB file does not give it, so it is inferred; `null` when unknown. */
  currency: string | null;
  /** This instrument's cycle number on the account (from 1) and the total number of such cycles. */
  cycleIndex: number;
  cycleCount: number;
  status: "open" | "closed";
  openedAt: Date;
  /** `null` for an open cycle. */
  closedAt: Date | null;
  /** Date of the cycle's last transaction (open or close). */
  lastActivityAt: Date;
  transactions: CycleTransaction[];
  dividends: CashEvent[];
  fees: CashEvent[];
  metrics: CycleMetrics;
};

export type Kpis = {
  contributions: string;
  cash: string;
  openValue: string;
  value: string;
  profit: string;
  /** `null` when nothing was deposited. */
  profitPercent: number | null;
  /** Money-weighted return in percent per year (XIRR); `null` when there is too little history. */
  xirr: number | null;
  /** Oldest valuation date in scope (so freshness is not overstated). `null` when there are no accounts. */
  asOf: Date | null;
  /** Σ cycle results in scope. */
  cyclesProfit: string;
  /** The part of the portfolio result that is not visible in any cycle. */
  unallocated: {
    total: string;
    interest: string;
    other: string;
    /** Results of closed accounts without a file (only in the sum of accounts). */
    closedAccounts: { product: string; result: string }[];
  };
};

export type PortfolioAccount = {
  id: number;
  product: string;
  accountNo: string;
  exportedAt: Date;
};

/** One dividend operation, with the name of the instrument that paid it. */
export type PortfolioDividend = {
  accountId: number;
  /** `null` when XTB gives no symbol. */
  ticker: string | null;
  instrumentName: string;
  category: string;
  occurredAt: Date;
  amount: string;
};

export type Portfolio = {
  accounts: PortfolioAccount[];
  history: PortfolioHistory;
  kpis: { all: Kpis; byAccount: Record<number, Kpis> };
  cycles: InvestmentCycle[];
  dividends: PortfolioDividend[];
};
