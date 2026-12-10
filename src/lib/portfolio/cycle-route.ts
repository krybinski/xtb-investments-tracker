import { ROUTES } from "@/lib/routes";
import type { InvestmentCycle } from "./types";

/** Route parameters of a cycle's page: the parts `InvestmentCycle.id` is made of. */
export type CycleRouteParams = { accountId: string; ticker: string; cycle: string };

export function cyclePath({
  accountId,
  ticker,
  cycleIndex,
}: Pick<InvestmentCycle, "accountId" | "ticker" | "cycleIndex">) {
  return `${ROUTES.investments}/${accountId}/${encodeURIComponent(ticker)}/${cycleIndex}`;
}

/** Route parameters may arrive URL-encoded; a malformed value is left as it is (and matches nothing). */
export function decodeTicker(ticker: string) {
  try {
    return decodeURIComponent(ticker);
  } catch {
    return ticker;
  }
}

export function findCycle(
  cycles: readonly InvestmentCycle[],
  { accountId, ticker, cycle }: CycleRouteParams,
) {
  const id = `${accountId}:${decodeTicker(ticker)}:${cycle}`;
  return cycles.find((c) => c.id === id) ?? null;
}
