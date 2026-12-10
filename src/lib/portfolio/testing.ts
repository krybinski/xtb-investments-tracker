import { CashOperationKind } from "@/lib/domain";
import { buildCycles } from "./cycles";
import type { CashEventInput, PositionInput } from "@/lib/portfolio/types";

export const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

/** A closed position by default (pass `closedAt: null` for an open one). */
export function position(overrides: Partial<PositionInput> = {}): PositionInput {
  return {
    accountId: 1,
    accountProduct: "IKE",
    positionId: "p1",
    ticker: "AAA.PL",
    instrumentName: "Alpha ETF",
    category: "ETF",
    openedAt: day("2026-01-01"),
    closedAt: day("2026-02-01"),
    volume: "1",
    openPrice: "100",
    closePrice: "110",
    purchaseValue: "100.00",
    value: "110.00",
    costs: "0.00",
    ...overrides,
  };
}

export function event(overrides: Partial<CashEventInput> = {}): CashEventInput {
  return {
    accountId: 1,
    ticker: "AAA.PL",
    occurredAt: day("2026-01-15"),
    kind: CashOperationKind.Dividend,
    amount: "5.00",
    ...overrides,
  };
}

/** Builds cycles from positions, for tests of code that works on cycles. */
export function cyclesOf(positions: PositionInput[], events: CashEventInput[] = []) {
  return buildCycles(positions, events).cycles;
}
