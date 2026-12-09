import { describe, expect, it } from "vitest";
import { buildIntegrityChecks } from "./checks";

const base = {
  cashAmounts: ["10.00", "-3.50"],
  cashTotal: "6.50",
  closedProfits: ["1.00", "2.00"],
  closedTotal: "3.00",
  openValues: ["100.00"],
  openValue: "100.00",
  openNetProfits: ["5.00"],
  openProfit: "5.00",
};

describe("buildIntegrityChecks", () => {
  it("passes when the sums match", () => {
    expect(buildIntegrityChecks(base).every((c) => c.ok)).toBe(true);
  });

  it("tolerates a one-cent difference but not more", () => {
    expect(buildIntegrityChecks({ ...base, cashTotal: "6.51" })[0].ok).toBe(true);
    expect(buildIntegrityChecks({ ...base, cashTotal: "6.52" })[0].ok).toBe(false);
  });

  it("reports expected and actual values", () => {
    expect(buildIntegrityChecks({ ...base, closedTotal: "9.00" })[1]).toEqual({
      id: "closed-total",
      expected: "9.00",
      actual: "3.00",
      ok: false,
    });
  });

  it("skips a check whose value is missing in the file", () => {
    const checks = buildIntegrityChecks({ ...base, openValue: null, openProfit: null });
    expect(checks.slice(2).map((c) => [c.expected, c.ok])).toEqual([
      [null, true],
      [null, true],
    ]);
  });
});
