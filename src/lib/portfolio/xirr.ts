import { Decimal } from "decimal.js";

/** A deposit (positive amount) or a withdrawal (negative amount) on one of the accounts. */
export type ExternalFlow = { occurredAt: Date; amount: string };

const DAY_MS = 86_400_000;
/** Shorter periods are not annualized: extrapolating a few days to a year gives meaningless numbers. */
export const MIN_XIRR_DAYS = 30;

/**
 * Money-weighted return (XIRR): the annual rate `r` at which the deposits and withdrawals, compounded, give
 * the final portfolio value: Σ cf / (1 + r)^(years since the first flow) = 0, where a deposit is an outflow
 * for the investor (−), a withdrawal an inflow (+), and the final value an inflow at the valuation date.
 *
 * Flows on the same day are netted first, so transfers between own accounts (a withdrawal on one account and
 * a deposit on another) cancel out. Returns the percentage per year, or `null` when it cannot be computed
 * (no deposits, a period shorter than `MIN_XIRR_DAYS`, a total loss, no solution).
 */
export function computeXirr(
  flows: readonly ExternalFlow[],
  finalValue: Decimal.Value,
  valuedAt: Date,
): number | null {
  const byDay = new Map<number, Decimal>();
  for (const flow of flows) {
    if (flow.occurredAt > valuedAt) continue;
    const day = Math.floor(flow.occurredAt.getTime() / DAY_MS);
    byDay.set(day, (byDay.get(day) ?? new Decimal(0)).minus(flow.amount));
  }
  const cashFlows = [...byDay.entries()]
    .map(([day, amount]) => ({ time: day * DAY_MS, amount: amount.toNumber() }))
    .filter((f) => f.amount !== 0)
    .toSorted((a, b) => a.time - b.time);

  const final = new Decimal(finalValue).toNumber();
  const first = cashFlows[0];
  if (!first || first.amount > 0) return null; // the first flow must be a deposit
  if ((valuedAt.getTime() - first.time) / DAY_MS < MIN_XIRR_DAYS) return null;
  cashFlows.push({ time: valuedAt.getTime(), amount: final });
  if (!cashFlows.some((f) => f.amount > 0)) return null;

  // x = ln(1 + r), so the discount factor is e^(−x·years) and any rate above −100% is covered.
  const npv = (x: number) =>
    cashFlows.reduce(
      (acc, f) => acc + f.amount * Math.exp((-x * (f.time - first.time)) / (365 * DAY_MS)),
      0,
    );

  let low = Math.log(0.001);
  let high = Math.log(1001);
  const atLow = npv(low);
  const atHigh = npv(high);
  if (!Number.isFinite(atLow) || !Number.isFinite(atHigh) || atLow * atHigh > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    const atMid = npv(mid);
    if (atMid * atLow > 0) low = mid;
    else high = mid;
  }
  const rate = Math.exp((low + high) / 2) - 1;
  // `+ 0` turns −0 into 0.
  return Math.round(rate * 10_000) / 100 + 0;
}
