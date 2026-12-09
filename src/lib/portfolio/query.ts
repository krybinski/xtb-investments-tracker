import type { InvestmentCycle } from "./types";

// Filtrowanie, sortowanie, wyszukiwanie i paginacja listy inwestycji (PLAN.md, sekcja 7).
// Wszystko działa na już policzonych cyklach, więc jest czyste i nie dotyka bazy.

export const PAGE_SIZES = [15, 30, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 15;

export const STATUS_FILTERS = ["all", "open", "closed"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const SORT_KEYS = [
  "instrument",
  "status",
  "count",
  "period",
  "invested",
  "value",
  "dividends",
  "profit",
  "profitPercent",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const SORT_DIRECTIONS = ["asc", "desc"] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export type InvestmentsQuery = {
  /** `null` oznacza wszystkie konta. */
  accountId: number | null;
  status: StatusFilter;
  search: string;
  page: number;
  pageSize: PageSize;
  /** `null` oznacza kolejność domyślną (patrz `compareCycles`). */
  sort: SortKey | null;
  sortDir: SortDirection;
};

/** Surowe parametry z adresu (zwykle tekst). Nieprawidłowe wartości zastępujemy domyślnymi. */
export type RawQuery = {
  account?: string | null;
  status?: string | null;
  q?: string | null;
  page?: string | null;
  size?: string | null;
  sort?: string | null;
  dir?: string | null;
};

const MAX_SEARCH_LENGTH = 100;

export function parseInvestmentsQuery(raw: RawQuery): InvestmentsQuery {
  const account = Number(raw.account);
  const size = Number(raw.size);
  const page = Number(raw.page);
  return {
    accountId: Number.isInteger(account) && account > 0 ? account : null,
    status: STATUS_FILTERS.find((s) => s === raw.status) ?? "all",
    search: (raw.q ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: PAGE_SIZES.find((s) => s === size) ?? DEFAULT_PAGE_SIZE,
    sort: SORT_KEYS.find((k) => k === raw.sort) ?? null,
    sortDir: SORT_DIRECTIONS.find((d) => d === raw.dir) ?? "asc",
  };
}

/** Małe litery bez znaków diakrytycznych (ł nie rozkłada się w NFD, więc mapujemy je ręcznie). */
export function normalizeSearch(value: string): string {
  return value.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/\p{M}/gu, "");
}

/**
 * Kolejność: najpierw cykle otwarte (od ostatniej transakcji), potem zamknięte od najnowszej daty zamknięcia,
 * czyli najdawniej zamknięte są na końcu. Remisy rozstrzyga ticker i identyfikator, żeby kolejność była stabilna.
 */
export function compareCycles(a: InvestmentCycle, b: InvestmentCycle): number {
  if (a.status !== b.status) return a.status === "open" ? -1 : 1;
  const byDate =
    a.status === "open"
      ? b.lastActivityAt.getTime() - a.lastActivityAt.getTime()
      : (b.closedAt?.getTime() ?? 0) - (a.closedAt?.getTime() ?? 0);
  return byDate || a.ticker.localeCompare(b.ticker) || a.id.localeCompare(b.id);
}

/** Wartość do porównania w danej kolumnie; `null` (brak danych) zawsze ląduje na końcu. */
function sortValue(c: InvestmentCycle, key: SortKey): number | string | null {
  const m = c.metrics;
  switch (key) {
    case "instrument":
      return c.ticker;
    case "status":
      return c.status === "open" ? 0 : 1;
    case "count":
      return m.transactionCount;
    case "period":
      return c.openedAt.getTime();
    case "invested":
      return Number(m.invested);
    case "value":
      return Number(m.value);
    case "dividends":
      return Number(m.dividends);
    case "profit":
      return Number(m.profit);
    case "profitPercent":
      return m.profitPercent;
  }
}

/** Sortowanie po kolumnie; remisy i wartości puste rozstrzyga kolejność domyślna. */
export function compareBy(
  key: SortKey,
  dir: SortDirection,
): (a: InvestmentCycle, b: InvestmentCycle) => number {
  const sign = dir === "asc" ? 1 : -1;
  return (a, b) => {
    const x = sortValue(a, key);
    const y = sortValue(b, key);
    if (x === null || y === null) {
      if (x !== y) return x === null ? 1 : -1;
      return compareCycles(a, b);
    }
    const cmp = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
    return cmp * sign || compareCycles(a, b);
  };
}

export type InvestmentsPage = {
  rows: InvestmentCycle[];
  /** Liczba wierszy po wszystkich filtrach (przed paginacją). */
  total: number;
  /** Numer strony po korekcie (np. za duży numer z adresu przechodzi na ostatnią stronę). */
  page: number;
  pageCount: number;
  pageSize: PageSize;
  /** Liczby wierszy według statusu przy aktywnym koncie i wyszukiwaniu (bez filtra statusu). */
  counts: Record<StatusFilter, number>;
};

export function queryInvestments(
  cycles: readonly InvestmentCycle[],
  query: InvestmentsQuery,
): InvestmentsPage {
  const needle = normalizeSearch(query.search);
  const scoped = cycles.filter(
    (c) =>
      (query.accountId === null || c.accountId === query.accountId) &&
      (needle === "" || normalizeSearch(`${c.ticker} ${c.instrumentName}`).includes(needle)),
  );

  const counts: Record<StatusFilter, number> = {
    all: scoped.length,
    open: scoped.filter((c) => c.status === "open").length,
    closed: scoped.filter((c) => c.status === "closed").length,
  };

  const filtered = scoped
    .filter((c) => query.status === "all" || c.status === query.status)
    .toSorted(query.sort ? compareBy(query.sort, query.sortDir) : compareCycles);

  const pageCount = Math.max(1, Math.ceil(filtered.length / query.pageSize));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * query.pageSize;

  return {
    rows: filtered.slice(start, start + query.pageSize),
    total: filtered.length,
    page,
    pageCount,
    pageSize: query.pageSize,
    counts,
  };
}
