// The vocabulary shared by the parser, the database, the calculations and the UI. The enum values are what
// the XTB files, the database and the URL contain, so changing one means migrating data.

/** The `Product` column of an XTB file. */
export enum AccountProduct {
  Ike = "IKE",
  Ikze = "IKZE",
  Main = "My Trades",
}

/** Accounts that money is transferred to from the main account, in the order they are listed. */
export const RETIREMENT_ACCOUNTS = [AccountProduct.Ike, AccountProduct.Ikze] as const;
export type RetirementAccount = (typeof RETIREMENT_ACCOUNTS)[number];

export enum CashOperationKind {
  /** An external deposit and transfers between own accounts. */
  Deposit = "deposit",
  Withdrawal = "withdrawal",
  StockPurchase = "stock_purchase",
  StockSell = "stock_sell",
  Dividend = "dividend",
  Interest = "interest",
  Fee = "fee",
  /** Saved but hidden in the UI (IKE/IKZE). */
  Tax = "tax",
  Other = "other",
}

/** The operations that count as “deposited”. */
export const CONTRIBUTION_KINDS = [
  CashOperationKind.Deposit,
  CashOperationKind.Withdrawal,
] as const;

export enum ImportStatus {
  Pending = "pending",
  Confirmed = "confirmed",
  Rejected = "rejected",
}

export enum CycleStatus {
  Open = "open",
  Closed = "closed",
}

/** What identifies and names an instrument. */
export interface InstrumentRef {
  ticker: string;
  instrumentName: string;
  /** XTB's category (e.g. “ETF”); decides the fallback icon. */
  category: string;
}

/** What identifies one investment cycle: enough to name it and to link to its page. */
export interface CycleRef extends InstrumentRef {
  /** `account:ticker:cycle number`, stable across refreshes. */
  id: string;
  accountId: number;
  accountProduct: string;
  /** This instrument's cycle number on the account (from 1) and the total number of such cycles. */
  cycleIndex: number;
  cycleCount: number;
}

/** The identity of a cycle without the rest of its data. */
export function toCycleRef({
  id,
  accountId,
  accountProduct,
  ticker,
  instrumentName,
  category,
  cycleIndex,
  cycleCount,
}: CycleRef): CycleRef {
  return {
    id,
    accountId,
    accountProduct,
    ticker,
    instrumentName,
    category,
    cycleIndex,
    cycleCount,
  };
}
