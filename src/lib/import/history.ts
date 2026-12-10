import { ImportStatus } from "@/lib/domain";
import type { ImportSummary } from "./types";

export type HistoryRow = {
  id: string;
  accountId: number;
  product: string;
  accountNo: string;
  fileName: string;
  status: ImportStatus;
  dateFrom: Date;
  dateTo: Date;
  exportedAt: Date;
  createdAt: Date;
  decidedAt: Date | null;
  summary: ImportSummary;
};

export type HistoryItem = Omit<HistoryRow, "accountId" | "summary"> & {
  /** What approving it added to the database. */
  added: { cash: number; closed: number };
  /** Pending ones always are; approved ones only while newest for their account. */
  deletable: boolean;
  /** Pending previews of the same account, which deleting this approved import rejects. */
  pendingOfAccount: number;
};

export function toHistory(rows: readonly HistoryRow[]): HistoryItem[] {
  const newest = new Map<number, HistoryRow>();
  const pending = new Map<number, number>();
  for (const row of rows) {
    if (row.status === ImportStatus.Pending) {
      pending.set(row.accountId, (pending.get(row.accountId) ?? 0) + 1);
    }
    if (row.status !== ImportStatus.Confirmed) continue;
    const current = newest.get(row.accountId);
    const later =
      !current ||
      (row.decidedAt?.getTime() ?? 0) - (current.decidedAt?.getTime() ?? 0) > 0 ||
      (row.decidedAt?.getTime() === current.decidedAt?.getTime() && row.id > current.id);
    if (later) newest.set(row.accountId, row);
  }

  return rows.map(({ accountId, summary, ...row }) => ({
    ...row,
    added: { cash: summary.inserted?.cash ?? 0, closed: summary.inserted?.closed ?? 0 },
    deletable: row.status !== ImportStatus.Confirmed || newest.get(accountId)?.id === row.id,
    pendingOfAccount: row.status === ImportStatus.Confirmed ? (pending.get(accountId) ?? 0) : 0,
  }));
}
