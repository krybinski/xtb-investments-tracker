import { Decimal } from "decimal.js";
import {
  AccountProduct,
  CashOperationKind,
  CONTRIBUTION_KINDS,
  RETIREMENT_ACCOUNTS,
} from "@/lib/domain";
import { sum, toMoney } from "@/lib/xtb/numbers";
import { withClosedAccounts } from "./closed-accounts";
import { buildCycles } from "./cycles";
import { buildHistory } from "./history";
import { computeKpis, type AccountFigures } from "./metrics";
import type { Kpis, Portfolio, PortfolioDividend, PortfolioInput } from "./types";

/** IKE and IKZE first, then the rest. */
const productRank = (product: string) => {
  const i = RETIREMENT_ACCOUNTS.findIndex((p) => p === product);
  return i === -1 ? Object.keys(AccountProduct).length : i;
};

/** Figures of the sum of accounts, including the closed ones that have no file. */
function buildKpis(input: PortfolioInput, cyclesProfit: Decimal): Kpis {
  const { input: complete, results: closedAccounts } = withClosedAccounts(input);

  const sumFor = (accountId: number, kinds?: readonly CashOperationKind[]) =>
    toMoney(
      sum(
        complete.sums
          .filter((s) => s.accountId === accountId && (!kinds || kinds.includes(s.kind)))
          .map((s) => s.total),
      ),
    );

  const figures = complete.accounts.map((a): AccountFigures => ({
    contributions: sumFor(a.id, CONTRIBUTION_KINDS),
    cash: sumFor(a.id),
    openValue: a.openValue,
    taxes: sumFor(a.id, [CashOperationKind.Tax]),
    interest: sumFor(a.id, [CashOperationKind.Interest]),
    asOf: a.exportedAt,
  }));

  const kpis = computeKpis(figures, cyclesProfit, complete.flows);
  // The results of closed accounts are listed on their own, not as “other”.
  const closedResult = sum(closedAccounts.map((a) => a.result));
  return {
    ...kpis,
    unallocated: {
      ...kpis.unallocated,
      closedAccounts,
      other: toMoney(new Decimal(kpis.unallocated.other).minus(closedResult)),
    },
  };
}

function toDividends({ positions, events }: PortfolioInput): PortfolioDividend[] {
  const instruments = new Map(positions.map((p) => [p.ticker, p]));
  return events
    .filter((e) => e.kind === CashOperationKind.Dividend)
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
}

/** Builds the portfolio from the input data: investment cycles, and the figures of all accounts together. */
export function buildPortfolio(input: PortfolioInput): Portfolio {
  const accounts = input.accounts
    .toSorted((a, b) => productRank(a.product) - productRank(b.product) || a.id - b.id)
    .map(({ id, product, accountNo, exportedAt }) => ({ id, product, accountNo, exportedAt }));

  const { cycles } = buildCycles(input.positions, input.events);

  return {
    accounts,
    history: buildHistory(withClosedAccounts(input).input),
    kpis: buildKpis(input, sum(cycles.map((c) => c.metrics.profit))),
    cycles,
    dividends: toDividends(input),
  };
}
