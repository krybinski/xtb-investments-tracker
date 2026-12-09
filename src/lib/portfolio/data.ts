import "server-only";
import { Decimal } from "decimal.js";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { accounts, cashOperations, closedPositions, imports, openPositions } from "@/lib/db/schema";
import type { CashOperationKind } from "@/lib/xtb/types";
import type { PortfolioInput, PositionInput } from "./types";

/**
 * Wczytuje z bazy wszystko, czego potrzebuje `buildPortfolio`. Uwzględnia tylko zatwierdzone importy.
 * Pozycje otwarte pochodzą wyłącznie z NAJNOWSZEGO zrzutu każdego konta (wg `exported_at`), więc starsze zrzuty
 * nie dublują pozycji, a wgranie starszego pliku nie cofa stanu.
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
    .where(eq(imports.status, "confirmed"))
    .orderBy(imports.accountId, desc(imports.exportedAt), desc(imports.createdAt));

  if (latest.length === 0) return { accounts: [], sums: [], events: [], positions: [] };

  const accountIds = latest.map((l) => l.accountId);
  const productById = new Map(latest.map((l) => [l.accountId, l.product]));

  const [sums, events, closed, open] = await Promise.all([
    db
      .select({
        accountId: cashOperations.accountId,
        kind: cashOperations.kind,
        total: sql<string>`sum(${cashOperations.amount})`,
      })
      .from(cashOperations)
      .where(inArray(cashOperations.accountId, accountIds))
      .groupBy(cashOperations.accountId, cashOperations.kind),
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
          inArray(cashOperations.kind, ["dividend", "fee"]),
        ),
      ),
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
      // Koszty (np. prowizje) wynikają z różnicy między wynikiem netto a (sprzedaż − zakup).
      costs: new Decimal(r.profitLoss)
        .minus(new Decimal(r.saleValue).minus(r.purchaseValue))
        .toFixed(2),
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
      purchaseValue: new Decimal(r.value).minus(r.netProfit).toFixed(2),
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
    sums: sums.map((s) => ({ ...s, kind: s.kind as CashOperationKind })),
    events: events.map((e) => ({ ...e, kind: e.kind as "dividend" | "fee" })),
    positions,
  };
}
