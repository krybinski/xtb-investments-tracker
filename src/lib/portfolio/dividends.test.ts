import { describe, expect, it } from "vitest";
import { ALL_YEARS, buildDividends } from "./dividends";
import type { PortfolioDividend } from "./types";

const paid = (occurredAt: string, amount: string, ticker: string | null = "A.PL") => ({
  accountId: 1,
  ticker,
  instrumentName: ticker ?? "",
  category: "STOCK",
  occurredAt: new Date(occurredAt),
  amount,
});

describe("buildDividends", () => {
  const dividends: PortfolioDividend[] = [
    paid("2024-03-10T10:00:00Z", "10.10"),
    paid("2026-03-10T10:00:00Z", "20.20"),
    paid("2026-03-20T10:00:00Z", "0.10", "B.US"),
    // 31 December in UTC, already January in Warsaw.
    paid("2025-12-31T23:30:00Z", "69.60", "B.US"),
  ];
  const result = buildDividends(dividends);

  it("sums by year and month in Warsaw time, keeping empty years in between", () => {
    expect(result.total).toBe("100.00");
    expect(result.years.map((y) => [y.year, y.total, y.count])).toEqual([
      [2026, "89.90", 3],
      [2025, "0.00", 0],
      [2024, "10.10", 1],
    ]);
    expect(result.years[0].months.slice(0, 3)).toEqual(["69.60", "0.00", "20.30"]);
  });

  it("ranks the payers per period with their share", () => {
    expect(result.payers[ALL_YEARS].map((p) => [p.ticker, p.total, p.share])).toEqual([
      ["B.US", "69.70", 69.7],
      ["A.PL", "30.30", 30.3],
    ]);
    expect(result.payers["2024"]).toHaveLength(1);
    expect(result.payers["2025"]).toEqual([]);
    expect(result.payers["2026"][0].lastPaidAt).toEqual(new Date("2026-03-20T10:00:00Z"));
  });

  it("is empty without dividends", () => {
    expect(buildDividends([])).toEqual({
      total: "0.00",
      count: 0,
      years: [],
      payers: { [ALL_YEARS]: [] },
    });
  });
});
