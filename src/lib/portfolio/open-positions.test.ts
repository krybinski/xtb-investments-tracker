import { describe, expect, it } from "vitest";
import { buildOpenPositions } from "./open-positions";
import { cyclesOf, day, event, position } from "./testing";

const held = { closedAt: null };

describe("buildOpenPositions", () => {
  it("counts only what has not been sold, without dividends", () => {
    const cycles = cyclesOf(
      [
        // Part of the position was sold, the rest is still held: one open cycle.
        position({ positionId: "sold", closedAt: day("2026-03-01"), value: "150.00" }),
        position({ positionId: "kept", ...held, purchaseValue: "200.00", value: "250.00" }),
      ],
      [event({ amount: "7.00" })],
    );

    expect(buildOpenPositions(cycles).positions).toMatchObject([
      { invested: "200.00", value: "250.00", profit: "50.00", profitPercent: 25 },
    ]);
  });

  it("skips closed investments, puts the largest first and adds up the totals", () => {
    const cycles = cyclesOf([
      position({ ticker: "CLOSED.PL" }),
      position({ ticker: "SMALL.PL", ...held, purchaseValue: "100.00", value: "90.00" }),
      position({ ticker: "BIG.PL", ...held, purchaseValue: "300.00", value: "400.00" }),
    ]);
    const result = buildOpenPositions(cycles);

    expect(result.positions.map((p) => p.ticker)).toEqual(["BIG.PL", "SMALL.PL"]);
    expect(result.total).toEqual({
      invested: "400.00",
      value: "490.00",
      profit: "90.00",
      profitPercent: 22.5,
    });
  });

  it("is empty when everything has been sold", () => {
    expect(buildOpenPositions(cyclesOf([position()]))).toEqual({
      positions: [],
      total: { invested: "0.00", value: "0.00", profit: "0.00", profitPercent: null },
    });
  });
});
