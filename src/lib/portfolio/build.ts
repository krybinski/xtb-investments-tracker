import { sum } from "@/lib/xtb/numbers";
import { buildCycles } from "./cycles";
import { buildHistory } from "./history";
import { computeKpis, type AccountFigures } from "./metrics";
import type { InvestmentCycle, Kpis, Portfolio, PortfolioInput } from "./types";

const PRODUCT_ORDER = ["IKE", "IKZE"];
const productRank = (product: string) => {
  const i = PRODUCT_ORDER.indexOf(product);
  return i === -1 ? PRODUCT_ORDER.length : i;
};

const cyclesProfit = (scope: readonly InvestmentCycle[]) => sum(scope.map((c) => c.metrics.profit));

/** Builds the portfolio from the input data: investment cycles and KPIs for each account and for the sum of accounts. */
export function buildPortfolio(input: PortfolioInput): Portfolio {
  const accounts = input.accounts
    .toSorted((a, b) => productRank(a.product) - productRank(b.product) || a.id - b.id)
    .map(({ id, product, accountNo, exportedAt }) => ({ id, product, accountNo, exportedAt }));

  const { cycles } = buildCycles(input.positions, input.events);

  const sumFor = (accountId: number, kinds: readonly string[] | "all") =>
    sum(
      input.sums
        .filter((s) => s.accountId === accountId && (kinds === "all" || kinds.includes(s.kind)))
        .map((s) => s.total),
    ).toFixed(2);

  const figures = new Map<number, AccountFigures>(
    input.accounts.map((a) => [
      a.id,
      {
        contributions: sumFor(a.id, ["deposit", "withdrawal"]),
        cash: sumFor(a.id, "all"),
        openValue: a.openValue,
        taxes: sumFor(a.id, ["tax"]),
        interest: sumFor(a.id, ["interest"]),
        asOf: a.exportedAt,
      },
    ]),
  );

  const byAccount: Record<number, Kpis> = {};
  for (const account of accounts) {
    byAccount[account.id] = computeKpis(
      [figures.get(account.id)!],
      cyclesProfit(cycles.filter((c) => c.accountId === account.id)),
      input.flows.filter((f) => f.accountId === account.id),
    );
  }
  const all = computeKpis([...figures.values()], cyclesProfit(cycles), input.flows);

  const instruments = new Map(input.positions.map((p) => [p.ticker, p]));
  const dividends = input.events
    .filter((e) => e.kind === "dividend")
    .map(({ accountId, ticker, occurredAt, amount }) => {
      const instrument = ticker === null ? undefined : instruments.get(ticker);
      return {
        accountId,
        ticker,
        instrumentName: instrument?.instrumentName ?? "",
        category: instrument?.category ?? "",
        occurredAt,
        amount,
      };
    });

  return {
    accounts,
    history: buildHistory(input),
    kpis: { all, byAccount },
    cycles,
    dividends,
  };
}
