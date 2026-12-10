import { describe, expect, it } from "vitest";
import { cyclePath, findCycle } from "./cycle-route";
import { cyclesOf, position } from "./testing";

const cycles = cyclesOf([
  position({ positionId: "1", ticker: "A B/C.PL" }),
  position({ positionId: "2", ticker: "VWCE.DE" }),
]);

describe("cycle route", () => {
  it("finds the cycle its path points to, also with characters that need encoding", () => {
    for (const cycle of cycles) {
      const [, , accountId, ticker, index] = cyclePath(cycle).split("/");
      expect(findCycle(cycles, { accountId, ticker, cycle: index })).toBe(cycle);
    }
  });

  it("is null for an unknown or malformed address", () => {
    const { accountId } = cycles[0];
    const route = { accountId: String(accountId), ticker: "VWCE.DE", cycle: "1" };
    expect(findCycle(cycles, { ...route, cycle: "2" })).toBeNull();
    expect(findCycle(cycles, { ...route, accountId: "x" })).toBeNull();
    expect(findCycle(cycles, { ...route, ticker: "%E0%A4%A" })).toBeNull();
  });
});
