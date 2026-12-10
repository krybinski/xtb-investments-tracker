import { CashOperationKind } from "@/lib/domain";
import { describe, expect, it } from "vitest";
import { buildPerformance, RANKING_SIZE } from "./performance";
import { cyclesOf, day, event, position } from "./testing";

const closed = (ticker: string, profit: number) =>
  position({
    positionId: ticker,
    ticker,
    instrumentName: ticker,
    purchaseValue: "100.00",
    value: (100 + profit).toFixed(2),
  });

describe("buildPerformance ranking", () => {
  it("lists the best and worst by profit, excluding zero results", () => {
    const p = buildPerformance(
      cyclesOf([closed("A.PL", 30), closed("B.PL", -20), closed("C.PL", 5), closed("D.PL", 0)]),
    );
    expect(p.best.map((c) => c.ticker)).toEqual(["A.PL", "C.PL"]);
    expect(p.worst.map((c) => c.ticker)).toEqual(["B.PL"]);
  });

  it("limits each list and puts the worst first", () => {
    const losers = Array.from({ length: RANKING_SIZE + 2 }, (_, i) => closed(`L${i}.PL`, -(i + 1)));
    const p = buildPerformance(cyclesOf(losers));
    expect(p.worst).toHaveLength(RANKING_SIZE);
    expect(p.worst[0].ticker).toBe(`L${RANKING_SIZE + 1}.PL`);
  });
});

describe("buildPerformance by year", () => {
  it("counts a transaction in the year it closed, and dividends and fees in the year they were booked", () => {
    const cycles = cyclesOf(
      [position({ openedAt: day("2025-11-01"), closedAt: day("2026-02-01"), value: "110.00" })],
      [
        event({ occurredAt: day("2025-12-10"), amount: "3.00" }),
        event({ occurredAt: day("2026-03-01"), amount: "2.00" }),
        event({ occurredAt: day("2026-03-02"), kind: CashOperationKind.Fee, amount: "-1.00" }),
      ],
    );
    const p = buildPerformance(cycles);
    expect(p.years).toEqual([
      { year: 2026, trades: "10.00", dividends: "2.00", fees: "-1.00", total: "11.00" },
      { year: 2025, trades: "0.00", dividends: "3.00", fees: "0.00", total: "3.00" },
    ]);
    expect(p.unrealized).toBe("0.00");
  });

  it("uses Warsaw time for the year boundary", () => {
    const cycles = cyclesOf([position({ closedAt: new Date("2026-12-31T23:30:00Z") })]);
    expect(buildPerformance(cycles).years.map((y) => y.year)).toEqual([2027]);
  });

  it("reports open positions as unrealized, and years plus unrealized add up to the cycle profits", () => {
    const cycles = cyclesOf([
      closed("A.PL", 30),
      position({ positionId: "o", ticker: "B.PL", closedAt: null, value: "90.00" }),
    ]);
    const p = buildPerformance(cycles);
    expect(p.unrealized).toBe("-10.00");
    expect(p.years[0].total).toBe("30.00");
  });
});
