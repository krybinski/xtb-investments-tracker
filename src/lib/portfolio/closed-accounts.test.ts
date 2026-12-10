import { describe, expect, it } from "vitest";
import { buildPortfolio } from "./build";
import { findClosedAccounts } from "./closed-accounts";
import { day } from "./testing";
import type { PortfolioInput } from "./types";

// Main account (1) and IKE (2). 3000 came from outside: 1000 went to IKE and 2000 to IKZE, which was closed
// later and paid 1800 back; that went to IKE too.
const moves = [
  { accountId: 1, on: "2026-01-02", rawType: "Deposit", amount: "3000.00" },
  { accountId: 1, on: "2026-01-02", rawType: "IKE deposit", amount: "-1000.00" },
  { accountId: 2, on: "2026-01-02", rawType: "IKE deposit", amount: "1000.00" },
  { accountId: 1, on: "2026-01-02", rawType: "IKZE deposit", amount: "-2000.00" },
  { accountId: 1, on: "2026-03-01", rawType: "IKZE return full", amount: "1800.00" },
  { accountId: 1, on: "2026-03-01", rawType: "IKE deposit", amount: "-1800.00" },
  { accountId: 2, on: "2026-03-01", rawType: "IKE deposit", amount: "1800.00" },
].map((m) => ({ ...m, occurredAt: day(m.on) }));

const total = (rows: typeof moves) => rows.reduce((a, r) => a + Number(r.amount), 0).toFixed(2);
const exportedAt = day("2026-04-01");

const input: PortfolioInput = {
  accounts: [
    { id: 1, product: "My Trades", accountNo: "1", exportedAt, openValue: "0.00" },
    { id: 2, product: "IKE", accountNo: "2", exportedAt, openValue: "0.00" },
  ],
  sums: [1, 2].map((id) => ({
    accountId: id,
    kind: "deposit" as const,
    total: total(moves.filter((m) => m.accountId === id)),
  })),
  cashDaily: moves.map((m) => ({
    accountId: m.accountId,
    day: m.on,
    contributions: m.amount,
    cash: m.amount,
    taxes: "0",
  })),
  events: [],
  flows: moves,
  transfers: moves.filter((m) => m.rawType !== "Deposit"),
  positions: [],
};

describe("closed accounts without a file", () => {
  const portfolio = buildPortfolio(input);

  it("keeps the money sent there in “total deposited” and shows what did not come back as a loss", () => {
    expect(portfolio.kpis.all).toMatchObject({
      contributions: "3000.00",
      value: "2800.00",
      profit: "-200.00",
      asOf: exportedAt,
      unallocated: { other: "0.00", closedAccounts: [{ product: "IKZE", result: "-200.00" }] },
    });
  });

  it("does not add the closed account to the list of accounts", () => {
    expect(portfolio.accounts.map((a) => a.id)).toEqual([2, 1]);
    expect(Object.keys(portfolio.history.byAccount)).toEqual(["1", "2"]);
    expect(portfolio.kpis.byAccount[1]).toMatchObject({ contributions: "0.00", profit: "0.00" });
    expect(portfolio.kpis.byAccount[2]).toMatchObject({ contributions: "2800.00" });
  });

  it("holds the money at cost until the return in the history", () => {
    const at = (date: string) => portfolio.history.all.find((p) => p.date === date);
    expect(at("2026-02-01")).toMatchObject({ deposits: 3000, value: 3000, profit: 0 });
    expect(at("2026-03-01")).toMatchObject({ deposits: 3000, value: 2800, profit: -200 });
  });

  it("leaves alone an account that is still open or has been imported", () => {
    const upToDeposit = input.transfers.filter((t) => t.occurredAt < day("2026-02-01"));
    expect(findClosedAccounts(new Set(["My Trades", "IKE"]), upToDeposit)).toEqual([]);
    expect(findClosedAccounts(new Set(["My Trades", "IKE", "IKZE"]), input.transfers)).toEqual([]);
  });
});
