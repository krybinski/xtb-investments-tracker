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

describe("buildPortfolio", () => {
  it("orders accounts IKE, IKZE, then the rest", () => {
    const { accounts } = buildPortfolio(
      input({ accounts: [account(3, "My Trades"), account(2, "IKZE"), account(1, "IKE")] }),
    );
    expect(accounts.map((a) => a.product)).toEqual(["IKE", "IKZE", "My Trades"]);
  });

  it("computes KPIs per account and for all accounts from cash sums and open value", () => {
    const portfolio = buildPortfolio(
      input({
        accounts: [
          { ...account(1, "IKE"), openValue: "550.00" },
          { ...account(2, "IKZE"), openValue: "100.00" },
        ],
        sums: [
          { accountId: 1, kind: "deposit", total: "1000.00" },
          { accountId: 1, kind: "stock_purchase", total: "-500.00" },
          { accountId: 1, kind: "tax", total: "-2.00" },
          { accountId: 2, kind: "deposit", total: "100.00" },
        ],
      }),
    );
    expect(portfolio.kpis.byAccount[1]).toMatchObject({
      contributions: "1000.00",
      cash: "498.00",
      value: "1048.00",
      profit: "50.00",
    });
    expect(portfolio.kpis.byAccount[2]).toMatchObject({ value: "200.00", profit: "100.00" });
    expect(portfolio.kpis.all).toMatchObject({
      contributions: "1100.00",
      value: "1248.00",
      profit: "150.00",
    });
  });

  it("attributes cycle profit to the right account", () => {
    const portfolio = buildPortfolio(
      input({
        accounts: [account(1, "IKE"), account(2, "IKZE")],
        positions: [position({ accountId: 2, accountProduct: "IKZE", value: "130.00" })],
        events: [event({ accountId: 2, amount: "5.00" })],
      }),
    );
    expect(portfolio.cycles).toHaveLength(1);
    expect(portfolio.kpis.byAccount[1].cyclesProfit).toBe("0.00");
    expect(portfolio.kpis.byAccount[2].cyclesProfit).toBe("35.00");
    expect(portfolio.kpis.all.cyclesProfit).toBe("35.00");
  });

  it("handles no accounts", () => {
    const portfolio = buildPortfolio(input());
    expect(portfolio.cycles).toEqual([]);
    expect(portfolio.kpis.all.value).toBe("0.00");
    expect(portfolio.kpis.all.asOf).toBeNull();
  });
});
