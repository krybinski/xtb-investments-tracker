import { describe, expect, it } from "vitest";
import {
  assignClosedDedupKeys,
  cashDedupKey,
  closedBaseKey,
  partitionByKnownKeys,
} from "@/lib/xtb/dedup";
import type { ClosedPositionDraft } from "@/lib/xtb/normalize";

const draft = (overrides: Partial<ClosedPositionDraft> = {}): ClosedPositionDraft => ({
  positionId: "1",
  ticker: "AAA.PL",
  instrumentName: "Alpha",
  category: "ETF",
  volume: "2",
  openPrice: "10",
  closePrice: "11",
  openedAt: new Date("2026-01-01T10:00:00Z"),
  closedAt: new Date("2026-02-01T10:00:00Z"),
  purchaseValue: "20.00",
  saleValue: "22.00",
  grossProfit: "2.00",
  profitLoss: "2.00",
  commission: "0.00",
  comment: null,
  ...overrides,
});

describe("closed position dedup keys", () => {
  it("numbers rows that are identical in every column", () => {
    const keys = assignClosedDedupKeys([draft(), draft(), draft()]).map((r) => r.dedupKey);
    expect(new Set(keys).size).toBe(3);
    expect(keys.map((k) => k.split("|").at(-1))).toEqual(["#0", "#1", "#2"]);
  });

  it("is stable: the same file gives the same keys", () => {
    const rows = [draft(), draft({ positionId: "2" }), draft()];
    expect(assignClosedDedupKeys(rows).map((r) => r.dedupKey)).toEqual(
      assignClosedDedupKeys(rows).map((r) => r.dedupKey),
    );
  });

  it("tells apart partial closings of the same position (different close time or volume)", () => {
    const a = closedBaseKey(draft());
    expect(closedBaseKey(draft({ closedAt: new Date("2026-03-01T10:00:00Z") }))).not.toBe(a);
    expect(closedBaseKey(draft({ volume: "1" }))).not.toBe(a);
  });

  it("tells apart rows that differ only by a cent in the sale value", () => {
    expect(closedBaseKey(draft({ saleValue: "22.01" }))).not.toBe(closedBaseKey(draft()));
  });

  it("does not number rows that differ", () => {
    const keys = assignClosedDedupKeys([draft(), draft({ positionId: "2" })]).map(
      (r) => r.dedupKey,
    );
    expect(keys.every((k) => k.endsWith("|#0"))).toBe(true);
  });

  it("uses the XTB id for cash operations", () => {
    expect(cashDedupKey({ xtbId: "42" })).toBe("42");
  });
});

describe("partitionByKnownKeys", () => {
  const rows = [{ k: "a" }, { k: "b" }, { k: "c" }];

  it("splits rows into fresh and known without changing the order", () => {
    const { fresh, known } = partitionByKnownKeys(rows, (r) => r.k, new Set(["b"]));
    expect(fresh.map((r) => r.k)).toEqual(["a", "c"]);
    expect(known.map((r) => r.k)).toEqual(["b"]);
  });

  it("treats everything as fresh when nothing is known, and as known on a repeated import", () => {
    expect(partitionByKnownKeys(rows, (r) => r.k, new Set()).fresh).toHaveLength(3);
    const again = partitionByKnownKeys(rows, (r) => r.k, new Set(["a", "b", "c"]));
    expect(again.fresh).toHaveLength(0);
    expect(again.known).toHaveLength(3);
  });
});
