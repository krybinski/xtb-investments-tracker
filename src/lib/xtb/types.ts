// Domain types of the XTB parser. Amounts and volumes are text (like `numeric` in Postgres)
// to avoid floating-point errors. Dates are in UTC.

export const CASH_OPERATION_KINDS = [
  "deposit", // an external deposit and transfers between own accounts
  "withdrawal",
  "stock_purchase",
  "stock_sell",
  "dividend",
  "interest",
  "fee",
  "tax", // saved but hidden in the UI (IKE/IKZE)
  "other",
] as const;

export type CashOperationKind = (typeof CASH_OPERATION_KINDS)[number];

export type NewCashOperation = {
  xtbId: string;
  rawType: string;
  kind: CashOperationKind;
  occurredAt: Date;
  amount: string;
  ticker: string | null;
  instrumentName: string | null;
  category: string | null;
  positionId: string | null;
  comment: string;
};

export type NewClosedPosition = {
  positionId: string;
  /** See `assignClosedDedupKeys` in dedup.ts. */
  dedupKey: string;
  ticker: string;
  instrumentName: string;
  category: string;
  volume: string;
  openPrice: string;
  closePrice: string;
  openedAt: Date;
  closedAt: Date;
  purchaseValue: string;
  saleValue: string;
  grossProfit: string;
  profitLoss: string;
  commission: string;
  comment: string | null;
};

export type NewOpenPosition = {
  positionId: string;
  ticker: string;
  instrumentName: string;
  category: string;
  volume: string;
  /** Current value in PLN. Purchase cost = value - netProfit. */
  value: string;
  netProfit: string;
  openPrice: string;
  currentPrice: string;
  openedAt: Date;
};

export type ParseWarning = {
  sheet: "Closed Positions" | "Cash Operations" | "Open Positions" | "Plik";
  /** Row number in the sheet, if the warning concerns a specific row. */
  row?: number;
  /** Key under `serverMessages.warnings`; the client translates it with `values`. */
  code: string;
  values?: Record<string, string | number>;
  /** Text of a warning stored before warnings became translatable (already Polish). Display as is. */
  legacyMessage?: string;
};

/** Comparison of the sum computed from rows with the value XTB gives in the file. */
export type IntegrityCheck = {
  /** Also the translation key under `serverMessages.checks`. */
  id: "cash-total" | "closed-total" | "open-value" | "open-profit";
  /** Value from the file. `null` when the file lacks it (check skipped). */
  expected: string | null;
  actual: string;
  ok: boolean;
};

export type ParsedXtbFile = {
  fileName: string;
  accountNo: string;
  /** Value of the Product column: "IKE", "IKZE" or "My Trades". */
  product: string;
  dateFrom: Date;
  dateTo: Date;
  /** The moment open positions are valued at ("Data as of report generated"). */
  exportedAt: Date;
  openValue: string;
  openProfit: string;
  /** Total rows from the file (Total and Profit/loss), to be saved in `imports.file_totals`. */
  totals: { cashTotal: string | null; closedTotal: string | null };
  cashOperations: NewCashOperation[];
  closedPositions: NewClosedPosition[];
  openPositions: NewOpenPosition[];
  warnings: ParseWarning[];
  checks: IntegrityCheck[];
};
