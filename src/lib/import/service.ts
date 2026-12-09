import "server-only";
import { and, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  accounts,
  cashOperations,
  closedPositions,
  imports,
  openPositions,
  type Account,
  type Import,
} from "@/lib/db/schema";
import { partitionByKnownKeys } from "@/lib/xtb/dedup";
import type { ParsedXtbFile } from "@/lib/xtb/types";
import { chunk } from "./chunk";
import { parseStaged, type StagedImport } from "./staged";
import type { ImportSummary } from "./types";

// Rozmiar paczek: tabele mają ~12-19 kolumn, więc 500 wierszy daje < 10 tys. parametrów.
const INSERT_BATCH = 500;
const LOOKUP_BATCH = 2000;

export type ConfirmResult =
  | { ok: true; inserted: { cash: number; closed: number; open: number } }
  | { ok: false; error: string };

// ---- Tworzenie importu oczekującego -------------------------------------------------------------

async function findKnownCashIds(accountId: number, ids: readonly string[]): Promise<Set<string>> {
  const known = new Set<string>();
  for (const part of chunk(ids, LOOKUP_BATCH)) {
    const rows = await db
      .select({ key: cashOperations.xtbId })
      .from(cashOperations)
      .where(and(eq(cashOperations.accountId, accountId), inArray(cashOperations.xtbId, part)));
    for (const row of rows) known.add(row.key);
  }
  return known;
}

async function findKnownClosedKeys(
  accountId: number,
  keys: readonly string[],
): Promise<Set<string>> {
  const known = new Set<string>();
  for (const part of chunk(keys, LOOKUP_BATCH)) {
    const rows = await db
      .select({ key: closedPositions.dedupKey })
      .from(closedPositions)
      .where(
        and(eq(closedPositions.accountId, accountId), inArray(closedPositions.dedupKey, part)),
      );
    for (const row of rows) known.add(row.key);
  }
  return known;
}

async function findOrCreateAccount(parsed: ParsedXtbFile): Promise<Account> {
  const [created] = await db
    .insert(accounts)
    .values({ xtbAccountNo: parsed.accountNo, product: parsed.product })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [existing] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.xtbAccountNo, parsed.accountNo));
  return existing;
}

/**
 * Zapisuje import ze statusem `pending`. W `staged` trafiają tylko NOWE rekordy (operacje i zamknięcia,
 * których nie ma jeszcze w bazie) oraz pełny zrzut pozycji otwartych. Istniejących danych nie dotykamy.
 */
export async function createPendingImport(
  parsed: ParsedXtbFile,
  fileSha256: string,
): Promise<string> {
  const account = await findOrCreateAccount(parsed);

  const [knownCash, knownClosed] = await Promise.all([
    findKnownCashIds(
      account.id,
      parsed.cashOperations.map((r) => r.xtbId),
    ),
    findKnownClosedKeys(
      account.id,
      parsed.closedPositions.map((r) => r.dedupKey),
    ),
  ]);
  const cash = partitionByKnownKeys(parsed.cashOperations, (r) => r.xtbId, knownCash);
  const closed = partitionByKnownKeys(parsed.closedPositions, (r) => r.dedupKey, knownClosed);

  const [previous] = await db
    .select({ dateTo: max(imports.dateTo) })
    .from(imports)
    .where(and(eq(imports.accountId, account.id), eq(imports.status, "confirmed")));
  const [duplicate] = await db
    .select({ id: imports.id, decidedAt: imports.decidedAt })
    .from(imports)
    .where(and(eq(imports.fileSha256, fileSha256), eq(imports.status, "confirmed")))
    .limit(1);

  const summary: ImportSummary = {
    counts: {
      cashNew: cash.fresh.length,
      cashKnown: cash.known.length,
      closedNew: closed.fresh.length,
      closedKnown: closed.known.length,
      openPositions: parsed.openPositions.length,
    },
    warnings: parsed.warnings,
    checks: parsed.checks,
    duplicateOf: duplicate
      ? { importId: duplicate.id, decidedAt: duplicate.decidedAt?.toISOString() ?? null }
      : null,
    gap:
      previous?.dateTo && parsed.dateFrom > previous.dateTo
        ? { previousDateTo: previous.dateTo.toISOString() }
        : null,
    productMismatch:
      account.product !== parsed.product ? { stored: account.product, file: parsed.product } : null,
  };

  const staged: StagedImport = {
    cashOperations: cash.fresh,
    closedPositions: closed.fresh,
    openPositions: parsed.openPositions,
  };

  const [created] = await db
    .insert(imports)
    .values({
      accountId: account.id,
      fileName: parsed.fileName.slice(0, 255),
      fileSha256,
      dateFrom: parsed.dateFrom,
      dateTo: parsed.dateTo,
      exportedAt: parsed.exportedAt,
      openValue: parsed.openValue,
      openProfit: parsed.openProfit,
      fileTotals: parsed.totals,
      status: "pending",
      staged,
      summary,
    })
    .returning({ id: imports.id });
  return created.id;
}

// ---- Zatwierdzanie i odrzucanie ---------------------------------------------------------------

/**
 * Zatwierdza import w jednej transakcji. Wiersz importu jest blokowany (`FOR UPDATE`), a rekordy
 * trafiają do bazy przez `ON CONFLICT DO NOTHING`, więc podwójne kliknięcie ani wyścig nie zdublują danych,
 * a istniejące rekordy nigdy nie są zmieniane.
 */
export async function confirmPendingImport(importId: string): Promise<ConfirmResult> {
  return db.transaction(async (tx): Promise<ConfirmResult> => {
    const [row] = await tx.select().from(imports).where(eq(imports.id, importId)).for("update");
    if (!row) return { ok: false, error: "Nie znaleziono importu." };
    if (row.status !== "pending") {
      return {
        ok: false,
        error:
          row.status === "confirmed"
            ? "Ten import został już zatwierdzony."
            : "Ten import został odrzucony.",
      };
    }

    let staged: StagedImport;
    try {
      staged = parseStaged(row.staged);
    } catch {
      return { ok: false, error: "Dane importu są uszkodzone. Wgraj plik ponownie." };
    }

    const base = { accountId: row.accountId, importId: row.id };
    let cash = 0;
    for (const part of chunk(staged.cashOperations, INSERT_BATCH)) {
      const inserted = await tx
        .insert(cashOperations)
        .values(part.map((r) => ({ ...r, ...base })))
        .onConflictDoNothing()
        .returning({ id: cashOperations.id });
      cash += inserted.length;
    }
    let closed = 0;
    for (const part of chunk(staged.closedPositions, INSERT_BATCH)) {
      const inserted = await tx
        .insert(closedPositions)
        .values(part.map((r) => ({ ...r, ...base })))
        .onConflictDoNothing()
        .returning({ id: closedPositions.id });
      closed += inserted.length;
    }
    for (const part of chunk(staged.openPositions, INSERT_BATCH)) {
      await tx.insert(openPositions).values(part.map((r) => ({ ...r, ...base })));
    }

    const inserted = { cash, closed, open: staged.openPositions.length };
    await tx
      .update(imports)
      .set({
        status: "confirmed",
        staged: null,
        decidedAt: sql`now()`,
        summary: { ...row.summary, inserted },
      })
      .where(eq(imports.id, row.id));
    return { ok: true, inserted };
  });
}

export async function rejectPendingImport(
  importId: string,
): Promise<{ ok: boolean; error?: string }> {
  const rejected = await db
    .update(imports)
    .set({ status: "rejected", staged: null, decidedAt: sql`now()` })
    .where(and(eq(imports.id, importId), eq(imports.status, "pending")))
    .returning({ id: imports.id });
  return rejected.length > 0
    ? { ok: true }
    : { ok: false, error: "Ten import został już rozpatrzony albo nie istnieje." };
}

// ---- Odczyt na potrzeby UI -----------------------------------------------------------------

export async function getImportWithAccount(
  importId: string,
): Promise<{ import: Import; account: Account } | null> {
  const [row] = await db
    .select({ import: imports, account: accounts })
    .from(imports)
    .innerJoin(accounts, eq(accounts.id, imports.accountId))
    .where(eq(imports.id, importId));
  return row ?? null;
}

/** `exported_at` najnowszego zatwierdzonego importu konta (to z niego pochodzi aktualna wycena). */
export async function getLatestConfirmedExportedAt(accountId: number): Promise<Date | null> {
  const [row] = await db
    .select({ exportedAt: max(imports.exportedAt) })
    .from(imports)
    .where(and(eq(imports.accountId, accountId), eq(imports.status, "confirmed")));
  return row?.exportedAt ?? null;
}

export type LastImport = {
  product: string;
  accountNo: string;
  dateTo: Date;
  exportedAt: Date;
};

/** Dla każdego konta: do kiedy sięgają zatwierdzone dane. Pomaga wybrać początek kolejnego eksportu. */
export async function getLastImports(): Promise<LastImport[]> {
  const rows = await db
    .select({
      product: accounts.product,
      accountNo: accounts.xtbAccountNo,
      dateTo: max(imports.dateTo),
      exportedAt: max(imports.exportedAt),
    })
    .from(imports)
    .innerJoin(accounts, eq(accounts.id, imports.accountId))
    .where(eq(imports.status, "confirmed"))
    .groupBy(accounts.id, accounts.product, accounts.xtbAccountNo)
    .orderBy(desc(max(imports.exportedAt)));
  return rows.flatMap((r) =>
    r.dateTo && r.exportedAt
      ? [{ product: r.product, accountNo: r.accountNo, dateTo: r.dateTo, exportedAt: r.exportedAt }]
      : [],
  );
}
