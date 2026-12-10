import {
  DEFAULT_QUERY,
  PAGE_SIZES,
  SortDirection,
  SortKey,
  StatusFilter,
  type InvestmentsQuery,
} from "./query";

/** The part of the list's state that is remembered between visits. */
export type TableSettings = Pick<InvestmentsQuery, "status" | "size" | "sort" | "dir">;

/** Settings saved in localStorage. Corrupted text or unknown values give `null` or the defaults, never an error. */
export function parseStoredSettings(text: string | null): TableSettings | null {
  try {
    const raw: unknown = JSON.parse(text ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const r = raw as Record<string, unknown>;
    return {
      status: Object.values(StatusFilter).find((s) => s === r.status) ?? DEFAULT_QUERY.status,
      size: PAGE_SIZES.find((s) => s === r.size) ?? DEFAULT_QUERY.size,
      sort: Object.values(SortKey).find((k) => k === r.sort) ?? DEFAULT_QUERY.sort,
      dir: Object.values(SortDirection).find((d) => d === r.dir) ?? DEFAULT_QUERY.dir,
    };
  } catch {
    return null;
  }
}
