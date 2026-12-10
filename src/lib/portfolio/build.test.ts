import { CashOperationKind } from "@/lib/domain";
import { describe, expect, it } from "vitest";
import { buildPortfolio } from "./build";
import { day, event, position } from "./testing";
import type { AccountInput, PortfolioInput } from "./types";

const account = (id: number, product: string): AccountInput => ({
  id,
  product,
  accountNo: `acc${id}`,
  exportedAt: day("2026-06-01"),
  openValue: "0.00",
});

const input = (overrides: Partial<PortfolioInput> = {}): PortfolioInput => ({
  accounts: [],
  sums: [],
  cashDaily: [],
  events: [],
  flows: [],
  transfers: [],
  positions: [],
  ...overrides,
});

const cashSum = (accountId: number, kind: CashOperationKind, total: string) => ({
  accountId,
  kind,
  total,
});

describe("buildPortfolio", () => {
  it("orders accounts IKE, IKZE, then the rest", () => {
    const { accounts } = buildPortfolio(
      input({ accounts: [account(3, "My Trades"), account(2, "IKZE"), account(1, "IKE")] }),
    );
    expect(accounts.map((a) => a.product)).toEqual(["IKE", "IKZE", "My Trades"]);
  });

  it("computes the KPIs of all accounts from cash sums and open value", () => {
    const portfolio = buildPortfolio(
      input({
        accounts: [
          { ...account(1, "IKE"), openValue: "550.00" },
          { ...account(2, "IKZE"), openValue: "100.00" },
        ],
        sums: [
          cashSum(1, CashOperationKind.Deposit, "1000.00"),
          cashSum(1, CashOperationKind.StockPurchase, "-500.00"),
          cashSum(1, CashOperationKind.Tax, "-2.00"),
          cashSum(2, CashOperationKind.Deposit, "100.00"),
        ],
      }),
    );
    expect(portfolio.kpis).toMatchObject({
      contributions: "1100.00",
      cash: "598.00",
      value: "1248.00",
      profit: "150.00",
    });
  });

  it("adds up the profit of the cycles of every account", () => {
    const portfolio = buildPortfolio(
      input({
        accounts: [account(1, "IKE"), account(2, "IKZE")],
        positions: [position({ accountId: 2, accountProduct: "IKZE", value: "130.00" })],
        events: [event({ accountId: 2, amount: "5.00" })],
      }),
    );
    expect(portfolio.cycles).toHaveLength(1);
    expect(portfolio.kpis.cyclesProfit).toBe("35.00");
  });

  it("handles no accounts", () => {
    const portfolio = buildPortfolio(input());
    expect(portfolio.cycles).toEqual([]);
    expect(portfolio.kpis.value).toBe("0.00");
    expect(portfolio.kpis.asOf).toBeNull();
  });
});
