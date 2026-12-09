// Typy domenowe parsera XTB. Kwoty i wolumeny są tekstem (jak `numeric` w Postgresie),
// żeby uniknąć błędów zmiennoprzecinkowych. Daty są w UTC.

export const CASH_OPERATION_KINDS = [
  "deposit", // wpłata z zewnątrz oraz przelewy między własnymi kontami
  "withdrawal",
  "stock_purchase",
  "stock_sell",
  "dividend",
  "interest",
  "fee",
  "tax", // zapisywane, ale ukrywane w UI (IKE/IKZE)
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
  /** Patrz `assignClosedDedupKeys` w dedup.ts. */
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
  /** Aktualna wartość w PLN. Koszt zakupu = value - netProfit. */
  value: string;
  netProfit: string;
  openPrice: string;
  currentPrice: string;
  openedAt: Date;
};

export type ParseWarning = {
  sheet: "Closed Positions" | "Cash Operations" | "Open Positions" | "Plik";
  /** Numer wiersza w arkuszu, jeśli ostrzeżenie dotyczy konkretnego wiersza. */
  row?: number;
  message: string;
};

/** Porównanie sumy policzonej z wierszy z wartością podaną przez XTB w pliku. */
export type IntegrityCheck = {
  id: "cash-total" | "closed-total" | "open-value" | "open-profit";
  label: string;
  /** Wartość z pliku. `null`, gdy plik jej nie zawiera (kontrola pominięta). */
  expected: string | null;
  actual: string;
  ok: boolean;
};

export type ParsedXtbFile = {
  fileName: string;
  accountNo: string;
  /** Wartość kolumny Product: "IKE", "IKZE" albo "My Trades". */
  product: string;
  dateFrom: Date;
  dateTo: Date;
  /** Chwila, na którą są wyceny pozycji otwartych ("Data as of report generated"). */
  exportedAt: Date;
  openValue: string;
  openProfit: string;
  /** Wiersze sum z pliku (Total i Profit/loss), do zapisania w `imports.file_totals`. */
  totals: { cashTotal: string | null; closedTotal: string | null };
  cashOperations: NewCashOperation[];
  closedPositions: NewClosedPosition[];
  openPositions: NewOpenPosition[];
  warnings: ParseWarning[];
  checks: IntegrityCheck[];
};
