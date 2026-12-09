import type { CashOperationKind } from "@/lib/xtb/types";

// Wynik obliczeń trafia do cache ("use cache"), więc zawiera tylko typy serializowalne:
// kwoty jako tekst (2 miejsca po przecinku), procenty jako liczby, daty jako Date.

// ---- Dane wejściowe (czysta logika nie dotyka bazy) -------------------------------------------

/** Jedna pozycja: zamknięcie (wiersz z `closed_positions`) albo pozycja otwarta z najnowszego zrzutu. */
export type PositionInput = {
  accountId: number;
  accountProduct: string;
  positionId: string;
  ticker: string;
  instrumentName: string;
  category: string;
  openedAt: Date;
  /** `null` dla pozycji otwartej. */
  closedAt: Date | null;
  volume: string;
  /** Cena otwarcia za jednostkę w walucie instrumentu (nie w PLN). */
  openPrice: string;
  /** Cena zamknięcia (zamknięte) albo bieżąca cena (otwarte), też w walucie instrumentu. */
  closePrice: string;
  /** Koszt zakupu: `purchase_value` (zamknięte) albo `value − net_profit` (otwarte). */
  purchaseValue: string;
  /** Wartość sprzedaży (zamknięte) albo aktualna wartość (otwarte). */
  value: string;
  /** Koszty wliczone w wynik, np. prowizje: `profit_loss − (sale_value − purchase_value)`. Dla otwartych 0. */
  costs: string;
};

/** Dywidenda lub opłata z operacji gotówkowych, przypisywana do cyklu po tickerze. */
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
  /** Chwila wyceny z najnowszego zatwierdzonego importu konta. */
  exportedAt: Date;
  /** `open_value` z tego importu (wartość pozycji otwartych). */
  openValue: string;
};

export type CashSumInput = { accountId: number; kind: CashOperationKind; total: string };

export type PortfolioInput = {
  accounts: AccountInput[];
  /** Sumy operacji gotówkowych według rodzaju (agregacja w bazie). */
  sums: CashSumInput[];
  events: CashEventInput[];
  positions: PositionInput[];
};

// ---- Wynik ------------------------------------------------------------------------------------

export type CashEvent = { occurredAt: Date; amount: string };

export type CycleTransaction = {
  positionId: string;
  openedAt: Date;
  closedAt: Date | null;
  volume: string;
  /** Cena kupna za jednostkę w walucie instrumentu. */
  openPrice: string;
  /** Cena sprzedaży za jednostkę, a dla pozycji otwartej (`closedAt === null`) bieżąca cena. */
  closePrice: string;
  purchaseValue: string;
  value: string;
  costs: string;
  profit: string;
  /** `null`, gdy koszt zakupu wynosi 0. */
  profitPercent: number | null;
};

export type CycleMetrics = {
  transactionCount: number;
  invested: string;
  value: string;
  dividends: string;
  /** Prowizje wliczone w wynik pozycji oraz opłaty z operacji gotówkowych (ujemne). */
  fees: string;
  profit: string;
  /** `null`, gdy nic nie zainwestowano (np. samo spinoff). */
  profitPercent: number | null;
};

export type InvestmentCycle = {
  /** `konto:ticker:numer cyklu`, stabilny między odświeżeniami. */
  id: string;
  accountId: number;
  accountProduct: string;
  ticker: string;
  instrumentName: string;
  category: string;
  /** Waluta cen instrumentu (np. USD). Plik XTB jej nie podaje, więc jest wywnioskowana; `null`, gdy nie wiadomo. */
  currency: string | null;
  /** Numer cyklu tego instrumentu na koncie (od 1) i liczba wszystkich takich cykli. */
  cycleIndex: number;
  cycleCount: number;
  status: "open" | "closed";
  openedAt: Date;
  /** `null` dla cyklu otwartego. */
  closedAt: Date | null;
  /** Data ostatniej transakcji (otwarcia lub zamknięcia) w cyklu. */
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
  /** `null`, gdy nic nie wpłacono. */
  profitPercent: number | null;
  /** Najstarsza data wyceny w zakresie (żeby nie zawyżać aktualności). `null`, gdy brak kont. */
  asOf: Date | null;
  /** Σ wyników cykli w zakresie. */
  cyclesProfit: string;
  /** Część wyniku portfela, której nie widać w żadnym cyklu. */
  unallocated: { total: string; interest: string; other: string };
};

export type PortfolioAccount = {
  id: number;
  product: string;
  accountNo: string;
  exportedAt: Date;
};

export type Portfolio = {
  accounts: PortfolioAccount[];
  kpis: { all: Kpis; byAccount: Record<number, Kpis> };
  cycles: InvestmentCycle[];
};
