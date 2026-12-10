import { CashOperationKind } from "@/lib/domain";
import { describe, expect, it } from "vitest";
import { buildCycles } from "@/lib/portfolio/cycles";
import { day, event, position } from "./testing";

describe("buildCycles: grouping positions", () => {
  it("merges overlapping positions of one instrument into one cycle", () => {
    const { cycles } = buildCycles(
      [
        position({ positionId: "a", openedAt: day("2026-01-01"), closedAt: day("2026-03-01") }),
        position({ positionId: "b", openedAt: day("2026-02-01"), closedAt: day("2026-04-01") }),
      ],
      [],
    );
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({
      status: "closed",
      openedAt: day("2026-01-01"),
      closedAt: day("2026-04-01"),
      cycleIndex: 1,
      cycleCount: 1,
    });
    expect(cycles[0].transactions.map((t) => t.positionId)).toEqual(["a", "b"]);
  });

  it("treats a position opened exactly when the previous one closes as the same cycle", () => {
    const { cycles } = buildCycles(
      [
        position({ positionId: "a", openedAt: day("2026-01-01"), closedAt: day("2026-02-01") }),
        position({ positionId: "b", openedAt: day("2026-02-01"), closedAt: day("2026-03-01") }),
      ],
      [],
    );
    expect(cycles).toHaveLength(1);
  });

  it("starts a new cycle when the instrument is bought again after a full close (reopening)", () => {
    const { cycles } = buildCycles(
      [
        position({
          positionId: "b",
          openedAt: day("2026-05-01"),
          closedAt: null,
          purchaseValue: "50.00",
          value: "60.00",
        }),
        position({ positionId: "a", openedAt: day("2026-01-01"), closedAt: day("2026-02-01") }),
      ],
      [],
    );
    expect(cycles).toHaveLength(2);
    expect(cycles.map((c) => [c.cycleIndex, c.cycleCount, c.status])).toEqual([
      [1, 2, "closed"],
      [2, 2, "open"],
    ]);
    expect(cycles.map((c) => c.id)).toEqual(["1:AAA.PL:1", "1:AAA.PL:2"]);
    expect(cycles[1].closedAt).toBeNull();
  });

  it("keeps a cycle open while a part of it is still open (partial closing)", () => {
    const { cycles } = buildCycles(
      [
        position({ positionId: "a", openedAt: day("2026-01-01"), closedAt: day("2026-02-01") }),
        position({
          positionId: "b",
          openedAt: day("2026-01-01"),
          closedAt: null,
          purchaseValue: "100.00",
          value: "130.00",
        }),
      ],
      [],
    );
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({ status: "open", closedAt: null });
    // 10 from the closed part + 30 from the open part
    expect(cycles[0].metrics).toMatchObject({
      invested: "200.00",
      value: "240.00",
      profit: "40.00",
    });
  });

  it("an open position swallows later ones: only one cycle", () => {
    const { cycles } = buildCycles(
      [
        position({ positionId: "a", closedAt: null }),
        position({ positionId: "b", openedAt: day("2026-06-01"), closedAt: null }),
      ],
      [],
    );
    expect(cycles).toHaveLength(1);
  });

  it("separates instruments and accounts", () => {
    const { cycles } = buildCycles(
      [
        position({ positionId: "a" }),
        position({ positionId: "b", ticker: "BBB.DE", instrumentName: "Beta" }),
        position({ positionId: "c", accountId: 2, accountProduct: "IKZE" }),
      ],
      [],
    );
    expect(cycles.map((c) => c.id).toSorted()).toEqual(["1:AAA.PL:1", "1:BBB.DE:1", "2:AAA.PL:1"]);
  });

  it("uses the last activity date and the details of the latest position", () => {
    const { cycles } = buildCycles(
      [
        position({
          positionId: "a",
          instrumentName: "Old name",
          openedAt: day("2026-01-01"),
          closedAt: day("2026-05-01"),
        }),
        position({
          positionId: "b",
          instrumentName: "New name",
          openedAt: day("2026-02-01"),
          closedAt: day("2026-03-01"),
        }),
      ],
      [],
    );
    expect(cycles[0].instrumentName).toBe("New name");
    expect(cycles[0].lastActivityAt).toEqual(day("2026-05-01"));
  });
});

describe("buildCycles: dividends and fees", () => {
  const twoCycles = [
    position({ positionId: "a", openedAt: day("2026-01-01"), closedAt: day("2026-02-01") }),
    position({ positionId: "b", openedAt: day("2026-06-01"), closedAt: day("2026-07-01") }),
  ];

  it("assigns a dividend inside a cycle to that cycle and adds it to the profit", () => {
    const { cycles } = buildCycles(twoCycles, [
      event({ occurredAt: day("2026-01-15"), amount: "4.00" }),
    ]);
    expect(cycles[0].dividends).toHaveLength(1);
    expect(cycles[0].metrics).toMatchObject({ dividends: "4.00", profit: "14.00" });
    expect(cycles[1].dividends).toHaveLength(0);
  });

  it("assigns a dividend after closing to the cycle that just closed", () => {
    const { cycles } = buildCycles(twoCycles, [
      event({ occurredAt: day("2026-03-10"), amount: "3.00" }),
    ]);
    expect(cycles[0].dividends.map((d) => d.amount)).toEqual(["3.00"]);
    expect(cycles[1].dividends).toHaveLength(0);
  });

  it("assigns a dividend after the last cycle closed to the last cycle", () => {
    const { cycles } = buildCycles(twoCycles, [event({ occurredAt: day("2026-12-01") })]);
    expect(cycles[1].dividends).toHaveLength(1);
  });

  it("assigns an event from before the first cycle to the first cycle", () => {
    const { cycles } = buildCycles(twoCycles, [event({ occurredAt: day("2025-12-01") })]);
    expect(cycles[0].dividends).toHaveLength(1);
  });

  it("subtracts fees and commissions from the profit", () => {
    const { cycles } = buildCycles(
      [position({ value: "110.00", costs: "-1.00" })],
      [event({ kind: CashOperationKind.Fee, amount: "-0.50" })],
    );
    // 110 − 100 + (−1 commission) + (−0.5 fee)
    expect(cycles[0].metrics).toMatchObject({ fees: "-1.50", profit: "8.50" });
    expect(cycles[0].fees).toHaveLength(1);
  });

  it("returns events with no ticker or no matching position as unassigned", () => {
    const noTicker = event({ ticker: null });
    const otherTicker = event({ ticker: "ZZZ.US" });
    const otherAccount = event({ accountId: 9 });
    const { cycles, unassigned } = buildCycles([position()], [noTicker, otherTicker, otherAccount]);
    expect(unassigned).toEqual([noTicker, otherTicker, otherAccount]);
    expect(cycles[0].dividends).toHaveLength(0);
  });
});

describe("buildCycles: partial closings", () => {
  it("keeps every closing of a position with the same ID as its own transaction", () => {
    // XTB writes one row per closing, all with the same position ID.
    const { cycles } = buildCycles(
      [
        position({
          positionId: "same",
          closedAt: day("2026-02-01"),
          purchaseValue: "50.00",
          value: "60.00",
        }),
        position({
          positionId: "same",
          closedAt: day("2026-03-01"),
          purchaseValue: "50.00",
          value: "40.00",
        }),
        position({ positionId: "same", closedAt: null, purchaseValue: "100.00", value: "110.00" }),
      ],
      [],
    );
    expect(cycles).toHaveLength(1);
    expect(cycles[0].transactions).toHaveLength(3);
    expect(cycles[0].metrics).toMatchObject({
      invested: "200.00",
      value: "210.00",
      profit: "10.00",
    });
  });

  it("returns nothing for no positions, and ignores events when there is nothing to attach them to", () => {
    const e = event();
    expect(buildCycles([], [e])).toEqual({ cycles: [], unassigned: [e] });
  });
});
