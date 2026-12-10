import "server-only";
import { Decimal } from "decimal.js";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { TIME_ZONE } from "@/i18n/config";
import { db } from "@/lib/db/client";
import { accounts, cashOperations, closedPositions, imports, openPositions } from "@/lib/db/schema";
import { CashOperationKind, CONTRIBUTION_KINDS, ImportStatus } from "@/lib/domain";
import { toMoney } from "@/lib/xtb/numbers";
import { RETURN_PATTERN, TRANSFER_PATTERN } from "@/lib/xtb/transfers";
import type { PortfolioInput, PositionInput } from "./types";

const rawTypeMatches = (pattern: string) =>
  sql`${cashOperations.rawType} ~* ${sql.raw(`'${pattern}'`)}`;

// Returns from IKE/IKZE imported before they were recognized are stored as "other". Stored operations are never
// modified, so their kind is corrected when read.
const kind = sql<CashOperationKind>`case when ${rawTypeMatches(RETURN_PATTERN)} then ${sql.raw(`'${CashOperationKind.Deposit}'`)} else ${cashOperations.kind}::text end`;

const kindIn = (kinds: readonly CashOperationKind[]) =>
  sql`${kind} in (${sql.raw(kinds.map((k) => `'${k}'`).join(", "))})`;

/**
 * Loads from the database everything `buildPortfolio` needs. Only approved imports count.
 * Open positions come solely from the LATEST snapshot of each account (by `exported_at`), so older snapshots
 * do not duplicate positions, and uploading an older file does not roll the state back.
 */
export async function loadPortfolioInput(): Promise<PortfolioInput> {
  const latest = await db
    .selectDistinctOn([imports.accountId], {
      importId: imports.id,
      accountId: imports.accountId,
      exportedAt: imports.exportedAt,
      openValue: imports.openValue,
      product: accounts.product,
      accountNo: accounts.xtbAccountNo,
    })
    .from(imports)
    .innerJoin(accounts, eq(accounts.id, imports.accountId))
    .where(eq(imports.status, ImportStatus.Confirmed))
    .orderBy(imports.accountId, desc(imports.exportedAt), desc(imports.createdAt));

  if (latest.length === 0)
    return {
      accounts: [],
      sums: [],
      cashDaily: [],
      events: [],
      flows: [],
      transfers: [],
      positions: [],
    };

  const accountIds = latest.map((l) => l.accountId);
  const productById = new Map(latest.map((l) => [l.accountId, l.product]));

  // Literals are inlined (not parameters), so Postgres sees the same expression in SELECT and GROUP BY.
  const day = sql<string>`to_char(${cashOperations.occurredAt} at time zone ${sql.raw(`'${TIME_ZONE}'`)}, 'YYYY-MM-DD')`;

  const [sums, cashDaily, events, flows, transfers, closed, open] = await Promise.all([
    db
      .select({
        accountId: cashOperations.accountId,
        kind,
        total: sql<string>`sum(${cashOperations.amount})`,
      })
      .from(cashOperations)
      .where(inArray(cashOperations.accountId, accountIds))
      .groupBy(cashOperations.accountId, kind),
    db
      .select({
        accountId: cashOperations.accountId,
        day,
        contributions: sql<string>`coalesce(sum(${cashOperations.amount}) filter (where ${kindIn(CONTRIBUTION_KINDS)}), 0)`,
        cash: sql<string>`sum(${cashOperations.amount})`,
        taxes: sql<string>`coalesce(sum(${cashOperations.amount}) filter (where ${kindIn([CashOperationKind.Tax])}), 0)`,
      })
      .from(cashOperations)
      .where(inArray(cashOperations.accountId, accountIds))
      .groupBy(cashOperations.accountId, day),
    db
      .select({
        accountId: cashOperations.accountId,
        ticker: cashOperations.ticker,
        occurredAt: cashOperations.occurredAt,
        kind: cashOperations.kind,
        amount: cashOperations.amount,
      })
      .from(cashOperations)
      .where(
        and(
          inArray(cashOperations.accountId, accountIds),
          inArray(cashOperations.kind, [CashOperationKind.Dividend, CashOperationKind.Fee]),
        ),
      ),
    db
      .select({
        accountId: cashOperations.accountId,
        occurredAt: cashOperations.occurredAt,
        amount: cashOperations.amount,
      })
      .from(cashOperations)
      .where(and(inArray(cashOperations.accountId, accountIds), kindIn(CONTRIBUTION_KINDS))),
    db
      .select({
        accountId: cashOperations.accountId,
        occurredAt: cashOperations.occurredAt,
        rawType: cashOperations.rawType,
        amount: cashOperations.amount,
      })
      .from(cashOperations)
      .where(and(inArray(cashOperations.accountId, accountIds), rawTypeMatches(TRANSFER_PATTERN))),
    db.select().from(closedPositions).where(inArray(closedPositions.accountId, accountIds)),
    db
      .select()
      .from(openPositions)
      .where(
        inArray(
          openPositions.importId,
          latest.map((l) => l.importId),
        ),
      ),
  ]);

  const positions: PositionInput[] = [
    ...closed.map((r) => ({
      accountId: r.accountId,
      accountProduct: productById.get(r.accountId)!,
      positionId: r.positionId,
      ticker: r.ticker,
      instrumentName: r.instrumentName,
      category: r.category,
      openedAt: r.openedAt,
      closedAt: r.closedAt,
      volume: r.volume,
      openPrice: r.openPrice,
      closePrice: r.closePrice,
      purchaseValue: r.purchaseValue,
      value: r.saleValue,
      // Costs (e.g. commissions) follow from the difference between the net result and (sale − purchase).
      costs: toMoney(
        new Decimal(r.profitLoss).minus(new Decimal(r.saleValue).minus(r.purchaseValue)),
      ),
    })),
    ...open.map((r) => ({
      accountId: r.accountId,
      accountProduct: productById.get(r.accountId)!,
      positionId: r.positionId,
      ticker: r.ticker,
      instrumentName: r.instrumentName,
      category: r.category,
      openedAt: r.openedAt,
      closedAt: null,
      volume: r.volume,
      openPrice: r.openPrice,
      closePrice: r.currentPrice,
      purchaseValue: toMoney(new Decimal(r.value).minus(r.netProfit)),
      value: r.value,
      costs: "0.00",
    })),
  ];

  return {
    accounts: latest.map((l) => ({
      id: l.accountId,
      product: l.product,
      accountNo: l.accountNo,
      exportedAt: l.exportedAt,
      openValue: l.openValue,
    })),
    cashDaily,
    sums,
    flows,
    transfers,
    events: events.map((e) => ({
      ...e,
      kind: e.kind as CashOperationKind.Dividend | CashOperationKind.Fee,
    })),
    positions,
  };
}
