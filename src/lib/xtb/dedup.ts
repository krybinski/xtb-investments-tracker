import type { ClosedPositionDraft } from "./normalize";
import type { NewClosedPosition } from "./types";

/**
 * Klucz deduplikacji pozycji zamkniętej.
 *
 * `Position ID` nie wystarcza, bo pozycja zamknięta częściami ma kilka wierszy z tym samym ID.
 * Para (Position ID, czas zamknięcia, wolumen) też kolidowała na prawdziwych danych: raz wiersz był
 * identyczny w każdej kolumnie, a raz dwa wiersze różniły się tylko wartością sprzedaży o grosz.
 * Dlatego dokładamy obie wartości, a identyczne wiersze numerujemy (`#0`, `#1`, …).
 * Wiersze identyczne są wymienne, więc liczy się tylko ich liczba.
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

/** Operacje gotówkowe mają stabilne, unikalne ID nadane przez XTB. */
export function cashDedupKey(operation: { xtbId: string }): string {
  return operation.xtbId;
}

/**
 * Dzieli rekordy z pliku na nowe i już znane (klucze istniejące w bazie).
 * Istniejących rekordów nigdy nie modyfikujemy: znane są tylko pomijane.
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
