import type { ImportSummary } from "./types";

/** What approving an import would mean, shared by the single and the multi-file preview. */
export function reviewImport(
  { exportedAt, summary }: { exportedAt: Date; summary: ImportSummary },
  latestExportedAt: Date | null,
) {
  const olderThanLatest = latestExportedAt !== null && exportedAt < latestExportedAt;
  const newRecords = summary.counts.cashNew + summary.counts.closedNew;
  const nothingNew = newRecords === 0;
  const failedChecks = summary.checks.filter((c) => !c.ok);
  return {
    olderThanLatest,
    newRecords,
    nothingNew,
    /** No new operations and an outdated valuation. */
    changesNothing: nothingNew && olderThanLatest,
    failedChecks,
    /** A red warning: the data may be wrong after approval. */
    needsAttention:
      summary.gap !== null || summary.productMismatch !== null || failedChecks.length > 0,
  };
}

/** The first account number that occurs twice, or `null`. */
export function findRepeatedAccount(files: readonly { accountNo: string }[]): string | null {
  const seen = new Set<string>();
  for (const { accountNo } of files) {
    if (seen.has(accountNo)) return accountNo;
    seen.add(accountNo);
  }
  return null;
}
