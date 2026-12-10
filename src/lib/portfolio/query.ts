import { CycleStatus } from "@/lib/domain";
import type { InvestmentCycle } from "./types";

// Filtering, sorting, searching and paginating the investments list (PLAN.md, section 7).
// Everything works on already computed cycles, so it is pure and does not touch the database.

export const PAGE_SIZES = [15, 30, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 15;

export enum StatusFilter {
  All = "all",
  Open = "open",
  Closed = "closed",
}

export enum SortKey {
  Instrument = "instrument",
  Status = "status",
  Count = "count",
  Period = "period",
  Invested = "invested",
  Value = "value",
  Dividends = "dividends",
  Profit = "profit",
  ProfitPercent = "profitPercent",
}

export enum SortDirection {
  Asc = "asc",
  Desc = "desc",
}

/** The state of the list, named as in the URL (see `search-params.ts`). */
export interface InvestmentsQuery {
  status: StatusFilter;
  /** Search text. */
  q: string;
  page: number;
  size: PageSize;
  /** `null` means the default order (see `compareCycles`). */
  sort: SortKey | null;
  dir: SortDirection;
}

export const DEFAULT_QUERY: InvestmentsQuery = {
  status: StatusFilter.All,
  q: "",
  page: 1,
  size: DEFAULT_PAGE_SIZE,
  sort: null,
  dir: SortDirection.Asc,
};

const MAX_SEARCH_LENGTH = 100;

/** Lowercase without diacritics (ł does not decompose in NFD, so we map it by hand). */
export function normalizeSearch(value: string): string {
  return value.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/\p{M}/gu, "");
}

/**
 * Order: open cycles first (by last transaction), then closed ones by newest close date,
 * i.e. the longest-closed are last. Ties are broken by ticker and id so the order is stable.
 */
export function compareCycles(a: InvestmentCycle, b: InvestmentCycle): number {
  if (a.status !== b.status) return a.status === CycleStatus.Open ? -1 : 1;
  const byDate =
    a.status === CycleStatus.Open
      ? b.lastActivityAt.getTime() - a.lastActivityAt.getTime()
      : (b.closedAt?.getTime() ?? 0) - (a.closedAt?.getTime() ?? 0);
  return byDate || a.ticker.localeCompare(b.ticker) || a.id.localeCompare(b.id);
}

/** Value to compare in a given column; `null` (no data) always lands last. */
function sortValue(c: InvestmentCycle, key: SortKey): number | string | null {
  const m = c.metrics;
  switch (key) {
    case SortKey.Instrument:
      return c.ticker;
    case SortKey.Status:
      return c.status === CycleStatus.Open ? 0 : 1;
    case SortKey.Count:
      return m.transactionCount;
    case SortKey.Period:
      return c.openedAt.getTime();
    case SortKey.Invested:
      return Number(m.invested);
    case SortKey.Value:
      return Number(m.value);
    case SortKey.Dividends:
      return Number(m.dividends);
    case SortKey.Profit:
      return Number(m.profit);
    case SortKey.ProfitPercent:
      return m.profitPercent;
  }
}

/** Sort by a column; ties and empty values are resolved by the default order. */
export function compareBy(
  key: SortKey,
  dir: SortDirection,
): (a: InvestmentCycle, b: InvestmentCycle) => number {
  const sign = dir === SortDirection.Asc ? 1 : -1;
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

export interface InvestmentsPage {
  rows: InvestmentCycle[];
  /** Number of rows after all filters (before pagination). */
  total: number;
  /** Page number after correction (e.g. a too-large number from the URL goes to the last page). */
  page: number;
  pageCount: number;
  pageSize: PageSize;
  /** Row counts by status for the search (without the status filter). */
  counts: Record<StatusFilter, number>;
}

const matchesStatus = (cycle: InvestmentCycle, filter: StatusFilter) =>
  filter === StatusFilter.All ||
  cycle.status === (filter === StatusFilter.Open ? CycleStatus.Open : CycleStatus.Closed);

export function queryInvestments(
  cycles: readonly InvestmentCycle[],
  query: InvestmentsQuery,
): InvestmentsPage {
  const needle = normalizeSearch(query.q.trim().slice(0, MAX_SEARCH_LENGTH));
  const scoped = cycles.filter(
    (c) => needle === "" || normalizeSearch(`${c.ticker} ${c.instrumentName}`).includes(needle),
  );

  const counts: Record<StatusFilter, number> = {
    all: scoped.length,
    open: scoped.filter((c) => c.status === CycleStatus.Open).length,
    closed: scoped.filter((c) => c.status === CycleStatus.Closed).length,
  };

  const filtered = scoped
    .filter((c) => matchesStatus(c, query.status))
    .toSorted(query.sort ? compareBy(query.sort, query.dir) : compareCycles);

  const pageCount = Math.max(1, Math.ceil(filtered.length / query.size));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * query.size;

  return {
    rows: filtered.slice(start, start + query.size),
    total: filtered.length,
    page,
    pageCount,
    pageSize: query.size,
    counts,
  };
}
