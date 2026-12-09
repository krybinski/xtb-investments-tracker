import { Decimal } from "decimal.js";
import { buildIntegrityChecks } from "./checks";
import { assignClosedDedupKeys } from "./dedup";
import { XtbParseError } from "./errors";
import { normalizeCash, normalizeClosed, normalizeOpen } from "./normalize";
import { toMoney } from "./numbers";
import { readXtbWorkbook } from "./parser";
import type { ParsedXtbFile, ParseWarning } from "./types";

/** Najczęstsza niepusta wartość (kolumna Product wskazuje konto: IKE, IKZE, My Trades). */
function mostCommon(values: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Parsuje plik XLSX wyeksportowany z xStation do typów domenowych.
 * Rzuca `XtbParseError` (z polskim komunikatem), gdy plik nie nadaje się do importu.
 * Pojedyncze błędne wiersze nie przerywają importu: trafiają do `warnings`.
 */
export async function parseXtbFile(
  data: Buffer | ArrayBuffer | Uint8Array,
  fileName: string,
): Promise<ParsedXtbFile> {
  const raw = await readXtbWorkbook(data);

  const cash = normalizeCash(raw.cash);
  const closed = normalizeClosed(raw.closed);
  const open = normalizeOpen(raw.open);
  const warnings: ParseWarning[] = [...cash.warnings, ...closed.warnings, ...open.warnings];

  // Konto: jeden plik = jedno konto, więc wszystkie wiersze powinny mieć ten sam Product.
  const allProducts = [...cash.products, ...closed.products, ...open.products];
  if (raw.openProduct) allProducts.push(raw.openProduct);
  const distinctProducts = new Set(allProducts);
  if (distinctProducts.size > 1) {
    throw new XtbParseError(
      `Plik zawiera dane z więcej niż jednego konta (${[...distinctProducts].join(", ")}). Wyeksportuj każde konto osobno.`,
    );
  }
  const product = mostCommon(allProducts);
  if (!product) {
    throw new XtbParseError("Nie udało się ustalić rodzaju konta (kolumna Product jest pusta).");
  }

  if (!raw.dateFrom || !raw.dateTo) {
    throw new XtbParseError(
      "Nie udało się odczytać zakresu dat eksportu („Date from (UTC)” i „Date to (UTC)”).",
    );
  }
  let exportedAt = raw.exportedAt;
  if (!exportedAt) {
    exportedAt = raw.dateTo;
    warnings.push({
      sheet: "Open Positions",
      message:
        "Brak daty „Data as of report generated”. Użyto końca zakresu eksportu jako daty wyceny.",
    });
  }

  const closedPositions = assignClosedDedupKeys(closed.rows);

  const computedOpenValue = open.rows.reduce((acc, r) => acc.plus(r.value), new Decimal(0));
  const computedOpenProfit = open.rows.reduce((acc, r) => acc.plus(r.netProfit), new Decimal(0));
  if (raw.openValue === null || raw.openProfit === null) {
    warnings.push({
      sheet: "Open Positions",
      message: "Brak metryk „Open position value/profit”. Policzono je z wierszy pozycji.",
    });
  }
  const openValue = raw.openValue === null ? computedOpenValue.toFixed(2) : toMoney(raw.openValue);
  const openProfit =
    raw.openProfit === null ? computedOpenProfit.toFixed(2) : toMoney(raw.openProfit);

  const checks = buildIntegrityChecks({
    cashAmounts: cash.rows.map((r) => r.amount),
    cashTotal: cash.total,
    closedProfits: closed.rows.map((r) => r.profitLoss),
    closedTotal: closed.total,
    openValues: open.rows.map((r) => r.value),
    openValue: raw.openValue === null ? null : openValue,
    openNetProfits: open.rows.map((r) => r.netProfit),
    openProfit: raw.openProfit === null ? null : openProfit,
  });

  return {
    fileName,
    accountNo: raw.accountNo,
    product,
    dateFrom: raw.dateFrom,
    dateTo: raw.dateTo,
    exportedAt,
    openValue,
    openProfit,
    totals: { cashTotal: cash.total, closedTotal: closed.total },
    cashOperations: cash.rows,
    closedPositions,
    openPositions: open.rows,
    warnings,
    checks,
  };
}
