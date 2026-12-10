import { Decimal } from "decimal.js";
import { dayOf } from "@/lib/dates";
import { CashOperationKind, RETIREMENT_ACCOUNTS, type RetirementAccount } from "@/lib/domain";
import { sum, toMoney } from "@/lib/xtb/numbers";
import { parseTransfer } from "@/lib/xtb/transfers";
import type { PortfolioInput, TransferInput } from "./types";

// A closed IKE/IKZE account whose file is not imported (XTB may no longer export it). Everything we know about it
// are the transfers on the other accounts: what was sent there and what came back. Without them the money sent to
// it would be missing from “total deposited” and the difference would show up as profit.

export interface ClosedAccount {
  product: RetirementAccount;
  /** Transfers seen on the imported accounts, oldest first. `amount`: into the closed account (+) or back (−). */
  transfers: { occurredAt: Date; amount: string }[];
  /** Sent there and never came back: the account's result with the opposite sign. */
  net: string;
  /** The imported account that received the full return. */
  returnedTo: number;
}

/**
 * Accounts that are closed (a full return, and nothing sent there afterwards) and not imported. An account that is
 * merely missing but still open is left alone: its money is not lost, we just do not see it.
 */
export function findClosedAccounts(
  importedProducts: ReadonlySet<string>,
  transfers: readonly TransferInput[],
): ClosedAccount[] {
  const closed: ClosedAccount[] = [];
  for (const product of RETIREMENT_ACCOUNTS) {
    if (importedProducts.has(product)) continue;
    const rows = transfers
      .flatMap((t) => {
        const parsed = parseTransfer(t.rawType);
        return parsed?.product === product ? [{ ...t, ...parsed }] : [];
      })
      .toSorted((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    const last = rows.findLastIndex((r) => r.isReturn && r.isFull);
    if (last === -1 || rows.slice(last + 1).some((r) => !r.isReturn)) continue;

    // The rows come from the other side of the transfer, so the sign flips.
    const moved = rows.map((r) => ({
      occurredAt: r.occurredAt,
      amount: toMoney(new Decimal(r.amount).negated()),
    }));
    closed.push({
      product,
      transfers: moved,
      net: toMoney(sum(moved.map((m) => m.amount))),
      returnedTo: rows[last].accountId,
    });
  }
  return closed;
}

/**
 * Adds a stand-in account (with a negative id) for each closed one: it holds what was sent there until the full
 * return, when what did not come back becomes a loss (or, if more came back, a gain). Its positions are unknown,
 * so in the history it is valued at the money sent there.
 */
export function withClosedAccounts(input: PortfolioInput) {
  const closed = findClosedAccounts(new Set(input.accounts.map((a) => a.product)), input.transfers);
  const result: PortfolioInput = {
    ...input,
    accounts: [...input.accounts],
    sums: [...input.sums],
    cashDaily: [...input.cashDaily],
    flows: [...input.flows],
  };

  closed.forEach((account, i) => {
    const id = -(i + 1);
    // Valued like the account that recorded the return, so it does not make the data look older.
    const { exportedAt } = input.accounts.find((a) => a.id === account.returnedTo)!;
    const written = toMoney(new Decimal(account.net).negated());
    result.accounts.push({
      id,
      product: account.product,
      accountNo: "",
      exportedAt,
      openValue: "0.00",
    });
    result.sums.push(
      { accountId: id, kind: CashOperationKind.Deposit, total: account.net },
      { accountId: id, kind: CashOperationKind.Other, total: written },
    );
    for (const { occurredAt, amount } of account.transfers) {
      result.cashDaily.push({
        accountId: id,
        day: dayOf(occurredAt),
        contributions: amount,
        cash: amount,
        taxes: "0",
      });
      result.flows.push({ accountId: id, occurredAt, amount });
    }
    result.cashDaily.push({
      accountId: id,
      day: dayOf(account.transfers.at(-1)!.occurredAt),
      contributions: "0",
      cash: written,
      taxes: "0",
    });
  });

  return {
    input: result,
    results: closed.map((a) => ({
      product: a.product,
      result: toMoney(new Decimal(a.net).negated()),
    })),
  };
}
