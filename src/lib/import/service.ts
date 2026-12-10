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
import { ImportStatus } from "@/lib/domain";
import { partitionByKnownKeys } from "@/lib/xtb/dedup";
import type { ParsedXtbFile } from "@/lib/xtb/types";
import { type Msg, msg } from "@/lib/message";
import { chunk } from "./chunk";
import { type HistoryItem, toHistory } from "./history";
import { parseStaged, type StagedImport } from "./staged";
import type { ImportSummary } from "./types";

// Batch size: tables have ~12-19 columns, so 500 rows give < 10k parameters.
const INSERT_BATCH = 500;
const LOOKUP_BATCH = 2000;

export type ConfirmResult =
  | { ok: true; inserted: { cash: number; closed: number; open: number } }
  | { ok: false; error: Msg };

// ---- Creating a pending import -------------------------------------------------------------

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
 * Saves the import with status `pending`. `staged` gets only NEW records (operations and closings
 * that are not yet in the database) and the full snapshot of open positions. We do not touch existing data.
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
    .where(and(eq(imports.accountId, account.id), eq(imports.status, ImportStatus.Confirmed)));
  const [duplicate] = await db
    .select({ id: imports.id, decidedAt: imports.decidedAt })
    .from(imports)
    .where(and(eq(imports.fileSha256, fileSha256), eq(imports.status, ImportStatus.Confirmed)))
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
      status: ImportStatus.Pending,
      staged,
      summary,
    })
    .returning({ id: imports.id });
  return created.id;
}

// ---- Approving and rejecting ---------------------------------------------------------------

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Thrown inside the transaction, so nothing of the whole approval is kept. */
class Refused extends Error {
  constructor(readonly reason: Msg) {
    super(reason.key);
  }
}

/**
 * Locks the accounts of these imports, so approving and deleting an account's imports never overlap.
 * Taken before any import row and in a fixed order, so they cannot deadlock each other.
 */
async function lockAccounts(tx: Transaction, importIds: readonly string[]) {
  await tx
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      inArray(
        accounts.id,
        tx
          .select({ id: imports.accountId })
          .from(imports)
          .where(inArray(imports.id, [...importIds])),
      ),
    )
    .orderBy(accounts.id)
    .for("no key update");
}

/**
 * Approves one import. The import row is locked (`FOR UPDATE`) and records reach the database through
 * `ON CONFLICT DO NOTHING`, so a double click or a race will not duplicate data, and existing records
 * are never changed.
 */
async function confirmWithin(tx: Transaction, importId: string) {
  const [row] = await tx.select().from(imports).where(eq(imports.id, importId)).for("update");
  if (!row) throw new Refused(msg("importNotFound"));
  if (row.status !== ImportStatus.Pending) {
    throw new Refused(
      msg(row.status === ImportStatus.Confirmed ? "importAlreadyApproved" : "importWasRejected"),
    );
  }

  let staged: StagedImport;
  try {
    staged = parseStaged(row.staged);
  } catch {
    throw new Refused(msg("importCorrupted"));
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
      status: ImportStatus.Confirmed,
      staged: null,
      // The wall clock, not the transaction's start: it orders the imports for deletion.
      decidedAt: sql`clock_timestamp()`,
      summary: { ...row.summary, inserted },
    })
    .where(eq(imports.id, row.id));
  return inserted;
}

/** Approves several imports in a single transaction: all of them or none. */
export async function confirmPendingImports(importIds: readonly string[]): Promise<ConfirmResult> {
  try {
    return await db.transaction(async (tx): Promise<ConfirmResult> => {
      await lockAccounts(tx, importIds);
      const total = { cash: 0, closed: 0, open: 0 };
      // A fixed lock order, so two simultaneous approvals cannot deadlock.
      for (const id of [...new Set(importIds)].toSorted()) {
        const inserted = await confirmWithin(tx, id);
        total.cash += inserted.cash;
        total.closed += inserted.closed;
        total.open += inserted.open;
      }
      return { ok: true, inserted: total };
    });
  } catch (error) {
    if (error instanceof Refused) return { ok: false, error: error.reason };
    throw error;
  }
}

export const confirmPendingImport = (importId: string) => confirmPendingImports([importId]);

export async function rejectPendingImports(
  importIds: readonly string[],
): Promise<{ ok: boolean; error?: Msg }> {
  const rejected = await db
    .update(imports)
    .set({ status: ImportStatus.Rejected, staged: null, decidedAt: sql`now()` })
    .where(and(inArray(imports.id, [...importIds]), eq(imports.status, ImportStatus.Pending)))
    .returning({ id: imports.id });
  return rejected.length > 0 ? { ok: true } : { ok: false, error: msg("importAlreadyDecided") };
}

export const rejectPendingImport = (importId: string) => rejectPendingImports([importId]);

// ---- Deleting ------------------------------------------------------------------------------

/**
 * Deletes an import together with the data it added. An approved import can only be deleted while it is the
 * account's newest approved one: a later import saved just what was missing then, so removing an earlier one
 * would leave a hole in the data. Pending previews of the account were computed against the data that goes
 * away, so they are rejected.
 */
export async function deletePendingOrNewestImport(
  importId: string,
): Promise<{ ok: true } | { ok: false; error: Msg }> {
  return db.transaction(async (tx) => {
    await lockAccounts(tx, [importId]);
    const [row] = await tx.select().from(imports).where(eq(imports.id, importId)).for("update");
    if (!row) return { ok: false, error: msg("importNotFound") };

    if (row.status === ImportStatus.Confirmed) {
      const [newest] = await tx
        .select({ id: imports.id })
        .from(imports)
        .where(
          and(eq(imports.accountId, row.accountId), eq(imports.status, ImportStatus.Confirmed)),
        )
        .orderBy(desc(imports.decidedAt), desc(imports.id))
        .limit(1);
      if (newest.id !== row.id) return { ok: false, error: msg("importNotNewest") };

      await tx
        .update(imports)
        .set({ status: ImportStatus.Rejected, staged: null, decidedAt: sql`now()` })
        .where(and(eq(imports.accountId, row.accountId), eq(imports.status, ImportStatus.Pending)));
      await tx.delete(cashOperations).where(eq(cashOperations.importId, row.id));
      await tx.delete(closedPositions).where(eq(closedPositions.importId, row.id));
    }
    // The open positions snapshot goes with the import (ON DELETE CASCADE).
    await tx.delete(imports).where(eq(imports.id, row.id));
    return { ok: true };
  });
}

// ---- Reading for the UI -----------------------------------------------------------------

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

/** `exported_at` of an account's latest approved import (the current valuation comes from it). */
export async function getLatestConfirmedExportedAt(accountId: number): Promise<Date | null> {
  const [row] = await db
    .select({ exportedAt: max(imports.exportedAt) })
    .from(imports)
    .where(and(eq(imports.accountId, accountId), eq(imports.status, ImportStatus.Confirmed)));
  return row?.exportedAt ?? null;
}

/** Approved and pending imports, newest upload first. Rejected ones hold no data, so they are left out. */
export async function getImportHistory(): Promise<HistoryItem[]> {
  const rows = await db
    .select({
      id: imports.id,
      accountId: imports.accountId,
      product: accounts.product,
      accountNo: accounts.xtbAccountNo,
      fileName: imports.fileName,
      status: imports.status,
      dateFrom: imports.dateFrom,
      dateTo: imports.dateTo,
      exportedAt: imports.exportedAt,
      createdAt: imports.createdAt,
      decidedAt: imports.decidedAt,
      summary: imports.summary,
    })
    .from(imports)
    .innerJoin(accounts, eq(accounts.id, imports.accountId))
    .where(inArray(imports.status, [ImportStatus.Confirmed, ImportStatus.Pending]))
    .orderBy(desc(imports.createdAt), desc(imports.id));
  return toHistory(rows);
}

export type LastImport = {
  product: string;
  accountNo: string;
  dateTo: Date;
  exportedAt: Date;
};

/** For each account: how far the approved data reaches. Helps choose the start of the next export. */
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
    .where(eq(imports.status, ImportStatus.Confirmed))
    .groupBy(accounts.id, accounts.product, accounts.xtbAccountNo)
    .orderBy(desc(max(imports.exportedAt)));
  return rows.flatMap((r) =>
    r.dateTo && r.exportedAt
      ? [{ product: r.product, accountNo: r.accountNo, dateTo: r.dateTo, exportedAt: r.exportedAt }]
      : [],
  );
}
