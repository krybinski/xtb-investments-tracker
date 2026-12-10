import { describe, expect, it } from "vitest";
import {
  computeCycleMetrics,
  computeKpis,
  percent,
  toTransaction,
  type AccountFigures,
} from "@/lib/portfolio/metrics";
import { day, position } from "./testing";

describe("percent", () => {
  it("computes a rounded percentage", () => {
    expect(percent("10", "300")).toBe(3.33);
    expect(percent("-5", "50")).toBe(-10);
  });
  it("returns null for a zero base", () => {
    expect(percent("10", "0")).toBeNull();
  });
  it("never returns a negative zero", () => {
    expect(Object.is(percent("-0.001", "1000"), 0)).toBe(true);
  });
});

describe("toTransaction", () => {
  it("profit = value − purchase cost + costs", () => {
    const t = toTransaction(position({ purchaseValue: "200.00", value: "230.00", costs: "-1.50" }));
    expect(t.profit).toBe("28.50");
    expect(t.profitPercent).toBe(14.25);
  });
  it("has no percentage when nothing was paid (e.g. a spinoff)", () => {
    expect(
      toTransaction(position({ purchaseValue: "0.00", value: "5.00" })).profitPercent,
    ).toBeNull();
  });
});

describe("computeCycleMetrics", () => {
  it("sums transactions, dividends and fees without float errors", () => {
    const transactions = [
      toTransaction(position({ purchaseValue: "0.10", value: "0.30" })),
      toTransaction(position({ purchaseValue: "0.20", value: "0.40", costs: "-0.01" })),
    ];
    const metrics = computeCycleMetrics(
      transactions,
      [{ occurredAt: day("2026-01-02"), amount: "0.10" }],
      [{ occurredAt: day("2026-01-03"), amount: "-0.02" }],
    );
    expect(metrics).toEqual({
      transactionCount: 2,
      invested: "0.30",
      value: "0.70",
      dividends: "0.10",
      fees: "-0.03",
      profit: "0.47",
      profitPercent: 156.67,
    });
  });
});

const account = (overrides: Partial<AccountFigures> = {}): AccountFigures => ({
  contributions: "1000.00",
  cash: "200.00",
  openValue: "900.00",
  taxes: "0.00",
  interest: "0.00",
  asOf: day("2026-06-01"),
  ...overrides,
});

describe("computeKpis", () => {
  it("value = cash + open positions, profit = value − contributions", () => {
    const kpis = computeKpis([account()], "60.00");
    expect(kpis).toMatchObject({
      value: "1100.00",
      profit: "100.00",
      profitPercent: 10,
      cyclesProfit: "60.00",
    });
  });

  it("adds taxes back to the profit but not to the value", () => {
    const kpis = computeKpis([account({ taxes: "-5.00" })], "0");
    expect(kpis.value).toBe("1100.00");
    expect(kpis.profit).toBe("105.00");
  });

  it("splits what is not visible in cycles into interest and other", () => {
    const kpis = computeKpis([account({ interest: "4.00" })], "60.00");
    expect(kpis.unallocated).toMatchObject({ total: "40.00", interest: "4.00", other: "36.00" });
  });

  it("sums accounts and reports the oldest valuation date", () => {
    const kpis = computeKpis(
      [
        account(),
        account({
          contributions: "500.00",
          cash: "0.00",
          openValue: "450.00",
          asOf: day("2026-05-01"),
        }),
      ],
      "0",
    );
    expect(kpis).toMatchObject({ contributions: "1500.00", value: "1550.00", profit: "50.00" });
    expect(kpis.asOf).toEqual(day("2026-05-01"));
  });

  it("has no percentage or XIRR without deposits, and no date without accounts", () => {
    const kpis = computeKpis([account({ contributions: "0.00" })], "0");
    expect(kpis.profitPercent).toBeNull();
    expect(kpis.xirr).toBeNull();
    expect(computeKpis([], "0").asOf).toBeNull();
  });
});
