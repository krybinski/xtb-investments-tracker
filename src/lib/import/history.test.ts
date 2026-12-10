import { ImportStatus } from "@/lib/domain";
import { describe, expect, it } from "vitest";
import { type HistoryRow, toHistory } from "./history";

const row = (id: string, over: Partial<HistoryRow> = {}): HistoryRow => ({
  id,
  accountId: 1,
  product: "IKE",
  accountNo: "1",
  fileName: `${id}.xlsx`,
  status: ImportStatus.Confirmed,
  dateFrom: new Date("2026-01-01"),
  dateTo: new Date("2026-06-01"),
  exportedAt: new Date("2026-06-01"),
  createdAt: new Date("2026-06-01"),
  decidedAt: new Date("2026-06-01"),
  summary: {
    counts: { cashNew: 0, cashKnown: 0, closedNew: 0, closedKnown: 0, openPositions: 0 },
    warnings: [],
    checks: [],
    duplicateOf: null,
    gap: null,
    productMismatch: null,
  },
  ...over,
});

describe("toHistory", () => {
  it("lets only the newest approved import of each account be deleted", () => {
    const items = toHistory([
      row("old"),
      row("new", { decidedAt: new Date("2026-07-01") }),
      row("other", { accountId: 2 }),
    ]);
    expect(items.map((i) => [i.id, i.deletable])).toEqual([
      ["old", false],
      ["new", true],
      ["other", true],
    ]);
  });

  it("always lets a pending import be deleted and counts it for the approved ones", () => {
    const [approved, waiting] = toHistory([
      row("a"),
      row("b", { status: ImportStatus.Pending, decidedAt: null }),
    ]);
    expect(approved).toMatchObject({ deletable: true, pendingOfAccount: 1 });
    expect(waiting).toMatchObject({ deletable: true, pendingOfAccount: 0 });
  });
});
