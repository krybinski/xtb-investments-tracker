import { describe, expect, it } from "vitest";
import { computeXirr } from "./xirr";

describe("computeXirr", () => {
  const valuedAt = new Date("2027-01-01T00:00:00Z");

  it("equals the simple return for one deposit held for a year", () => {
    // 2026 is not a leap year: exactly 365 days.
    const rate = computeXirr(
      [{ occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" }],
      "1100",
      valuedAt,
    );
    expect(rate).toBeCloseTo(10, 1);
  });

  it("is negative for a loss", () => {
    const rate = computeXirr(
      [{ occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" }],
      "900",
      valuedAt,
    );
    expect(rate).toBeCloseTo(-10, 1);
  });

  it("nets transfers between own accounts on the same day", () => {
    const at = new Date("2026-01-01T08:00:00Z");
    const flows = [
      { occurredAt: at, amount: "1000" },
      { occurredAt: new Date("2026-07-01T08:00:00Z"), amount: "500" },
      { occurredAt: new Date("2026-07-01T09:00:00Z"), amount: "-500" },
    ];
    const withTransfer = computeXirr(flows, "1100", valuedAt);
    const without = computeXirr(flows.slice(0, 1), "1100", valuedAt);
    expect(withTransfer).toBe(without);
  });

  it("returns null for a period shorter than 30 days, without deposits, or when the first flow is a withdrawal", () => {
    const early = new Date("2026-12-20T00:00:00Z");
    expect(computeXirr([{ occurredAt: early, amount: "1000" }], "1100", valuedAt)).toBeNull();
    expect(computeXirr([], "1100", valuedAt)).toBeNull();
    expect(
      computeXirr(
        [{ occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "-100" }],
        "1100",
        valuedAt,
      ),
    ).toBeNull();
  });

  it("ignores flows after the valuation date", () => {
    const flows = [
      { occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" },
      { occurredAt: new Date("2027-02-01T00:00:00Z"), amount: "9999" },
    ];
    expect(computeXirr(flows, "1100", valuedAt)).toBeCloseTo(10, 1);
  });
});

describe("computeXirr with several flows", () => {
  const valuedAt = new Date("2027-01-01T00:00:00Z");

  it("weights a later deposit by the time it was invested", () => {
    // 1000 for a year and 1000 for half a year, worth 2200 at the end: a bit above 10% a year.
    const rate = computeXirr(
      [
        { occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" },
        { occurredAt: new Date("2026-07-02T00:00:00Z"), amount: "1000" },
      ],
      "2200",
      valuedAt,
    )!;
    expect(rate).toBeGreaterThan(10);
    expect(rate).toBeLessThan(25);
  });

  it("counts a withdrawal as money taken out", () => {
    const withWithdrawal = computeXirr(
      [
        { occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" },
        { occurredAt: new Date("2026-07-01T00:00:00Z"), amount: "-500" },
      ],
      "600",
      valuedAt,
    )!;
    const noWithdrawal = computeXirr(
      [{ occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" }],
      "600",
      valuedAt,
    )!;
    expect(withWithdrawal).toBeGreaterThan(noWithdrawal);
  });

  it("returns null for a total loss", () => {
    expect(
      computeXirr(
        [{ occurredAt: new Date("2026-01-01T00:00:00Z"), amount: "1000" }],
        "0",
        valuedAt,
      ),
    ).toBeNull();
  });
});
