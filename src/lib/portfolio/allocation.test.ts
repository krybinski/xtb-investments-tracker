import { describe, expect, it } from "vitest";
import { buildAllocation } from "./allocation";
import { buildOpenPositions } from "./open-positions";
import { cyclesOf, position } from "./testing";

const held = { closedAt: null };

describe("buildAllocation", () => {
  it("combines accounts before ranking and weights only the unsold value", () => {
    const open = buildOpenPositions(
      cyclesOf([
        position({ positionId: "sold", value: "500.00" }),
        position({ ...held, positionId: "kept", value: "0.10" }),
        position({ ...held, accountId: 2, accountProduct: "IKZE", value: "0.20" }),
        position({ ...held, ticker: "BBB.PL", value: "0.25" }),
        position({ ...held, ticker: "CCC.PL", value: "0.05" }),
      ]),
    );

    const items = buildAllocation(open);
    expect(items).toMatchObject([
      { ticker: "AAA.PL", value: "0.30", share: 50 },
      { ticker: "BBB.PL", value: "0.25" },
      { ticker: "CCC.PL", value: "0.05" },
    ]);
    expect(items.reduce((sum, item) => sum + item.share, 0)).toBeCloseTo(100);
  });

  it("gives a single holding the full circle and skips zero values", () => {
    const open = buildOpenPositions(
      cyclesOf([position(held), position({ ...held, ticker: "BBB.PL", value: "0.00" })]),
    );
    expect(buildAllocation(open)).toMatchObject([{ ticker: "AAA.PL", share: 100 }]);
  });

  it("preserves small slices even when the displayed percentage would round to zero", () => {
    const open = buildOpenPositions(
      cyclesOf([
        position({ ...held, value: "9999.99" }),
        position({ ...held, ticker: "TINY.PL", value: "0.01" }),
      ]),
    );
    expect(buildAllocation(open)[1].share).toBeCloseTo(0.0001, 6);
  });

  it("omits the chart when there is no value to divide", () => {
    expect(buildAllocation(buildOpenPositions([]))).toEqual([]);
    const open = buildOpenPositions(cyclesOf([position({ ...held, value: "0.00" })]));
    expect(buildAllocation(open)).toEqual([]);
  });
});
