import { describe, expect, it } from "vitest";
import { findRepeatedAccount, reviewImport } from "./review";
import type { ImportSummary } from "./types";

const summary = (over: Partial<ImportSummary> = {}): ImportSummary => ({
  counts: { cashNew: 0, cashKnown: 3, closedNew: 0, closedKnown: 1, openPositions: 2 },
  warnings: [],
  checks: [],
  duplicateOf: null,
  gap: null,
  productMismatch: null,
  ...over,
});
const exportedAt = new Date("2026-06-01T10:00:00Z");
const later = new Date("2026-07-01T10:00:00Z");

describe("reviewImport", () => {
  it("changes nothing only without new records and with a newer valuation in the database", () => {
    expect(reviewImport({ exportedAt, summary: summary() }, later).changesNothing).toBe(true);
    expect(reviewImport({ exportedAt, summary: summary() }, null).changesNothing).toBe(false);
    const counts = { ...summary().counts, closedNew: 1 };
    const withNew = reviewImport({ exportedAt, summary: summary({ counts }) }, later);
    expect(withNew).toMatchObject({ changesNothing: false, newRecords: 1 });
  });

  it("needs attention on a data gap or a failed check", () => {
    expect(reviewImport({ exportedAt, summary: summary() }, null).needsAttention).toBe(false);
    const gap = { previousDateTo: later.toISOString() };
    expect(reviewImport({ exportedAt, summary: summary({ gap }) }, null).needsAttention).toBe(true);
    const checks = [{ id: "cash-total" as const, ok: false, expected: "1.00", actual: "2.00" }];
    expect(reviewImport({ exportedAt, summary: summary({ checks }) }, null).needsAttention).toBe(
      true,
    );
  });
});

describe("findRepeatedAccount", () => {
  it("returns the account that two files share", () => {
    expect(findRepeatedAccount([{ accountNo: "1" }, { accountNo: "2" }])).toBeNull();
    expect(findRepeatedAccount([{ accountNo: "1" }, { accountNo: "2" }, { accountNo: "1" }])).toBe(
      "1",
    );
  });
});
