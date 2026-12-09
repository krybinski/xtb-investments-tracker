import {
  PAGE_SIZES,
  SORT_DIRECTIONS,
  SORT_KEYS,
  STATUS_FILTERS,
  type PageSize,
  type SortDirection,
  type SortKey,
  type StatusFilter,
} from "./query";

export type TableSettings = {
  status: StatusFilter;
  size: PageSize;
  sort: SortKey | null;
  dir: SortDirection;
};

/** Settings saved in localStorage. Corrupted text or unknown values give `null` or the defaults, never an error. */
export function parseStoredSettings(text: string | null): TableSettings | null {
  try {
    const raw: unknown = JSON.parse(text ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    return {
      status: STATUS_FILTERS.find((s) => s === r.status) ?? "all",
      size: PAGE_SIZES.find((s) => s === r.size) ?? PAGE_SIZES[0],
      sort: SORT_KEYS.find((k) => k === r.sort) ?? null,
      dir: SORT_DIRECTIONS.find((d) => d === r.dir) ?? "asc",
    };
  } catch {
    return null;
  }
}
