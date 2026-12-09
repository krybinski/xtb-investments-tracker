import type { ClosedPositionDraft } from "./normalize";
import type { NewClosedPosition } from "./types";

/**
 * Deduplication key of a closed position.
 *
 * `Position ID` is not enough, because a position closed in parts has several rows with the same ID.
 * The (Position ID, close time, volume) triple also collided on real data: once a row was
 * identical in every column, and once two rows differed only by the sale value by a cent.
 * So we add both values, and number identical rows (`#0`, `#1`, …).
 * Identical rows are interchangeable, so only their count matters.
 */
export function closedBaseKey(row: ClosedPositionDraft): string {
  return [
    row.positionId,
    row.closedAt.getTime(),
    row.volume,
    row.saleValue,
    row.purchaseValue,
  ].join("|");
}

export function assignClosedDedupKeys(rows: readonly ClosedPositionDraft[]): NewClosedPosition[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const base = closedBaseKey(row);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    return { ...row, dedupKey: `${base}|#${occurrence}` };
  });
}

/** Cash operations have stable, unique IDs assigned by XTB. */
export function cashDedupKey(operation: { xtbId: string }): string {
  return operation.xtbId;
}

/**
 * Splits records from the file into new and already known (keys existing in the database).
 * We never modify existing records: known ones are only skipped.
 */
export function partitionByKnownKeys<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  knownKeys: ReadonlySet<string>,
): { fresh: T[]; known: T[] } {
  const fresh: T[] = [];
  const known: T[] = [];
  for (const row of rows) {
    (knownKeys.has(keyOf(row)) ? known : fresh).push(row);
  }
  return { fresh, known };
}
