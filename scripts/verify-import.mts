// Verifies the import flow (upload → preview → approve/reject) against a real database.
// WARNING: the script writes data, so it only runs on a database whose name ends with "_test".
//
//   DATABASE_URL=<test database URL> pnpm db:migrate
//   DATABASE_URL=<test database URL> pnpm import:verify
import ExcelJS from "exceljs";
import { sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { db } from "@/lib/db/client";
import { accounts, cashOperations, closedPositions, imports, openPositions } from "@/lib/db/schema";
import {
  confirmPendingImport,
  confirmPendingImports,
  createPendingImport,
  deletePendingOrNewestImport,
  getImportHistory,
  getImportWithAccount,
  getLastImports,
  rejectPendingImport,
} from "@/lib/import/service";
import { parseStaged } from "@/lib/import/staged";
import { parseXtbFile } from "@/lib/xtb/parse";

const dbName = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  } catch {
    return "";
  }
})();
if (!dbName.endsWith("_test")) {
  console.error("Refused: DATABASE_URL must point to a test database (its name ends with _test).");
  process.exit(1);
}

let failures = 0;
const check = (ok: boolean, message: string) => {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗"} ${message}`);
};
const count = async (
  table: typeof cashOperations | typeof closedPositions | typeof openPositions,
) => (await db.select({ n: sql<number>`count(*)::int` }).from(table))[0].n;
const fingerprint = async () =>
  (
    await db.execute<{ h: string }>(sql`
      select md5(
        coalesce((select string_agg(c::text, '|' order by id) from cash_operations c), '') ||
        coalesce((select string_agg(c::text, '|' order by id) from closed_positions c), '')
      ) as h`)
  )[0].h;

const FILE = "sample-data/IKE_53852359_2025-12-31_2026-12-09.xlsx";
const original = readFileSync(FILE);

async function mutate(fn: (wb: ExcelJS.Workbook) => void): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(original as never);
  fn(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const upload = async (buffer: Buffer, name = "test.xlsx") =>
  createPendingImport(
    await parseXtbFile(buffer, name),
    createHash("sha256").update(buffer).digest("hex"),
  );

console.log("Cleaning the test database");
await db.execute(
  sql`truncate table open_positions, closed_positions, cash_operations, imports, accounts restart identity cascade`,
);

console.log("\n1) First import: the preview saves nothing");
const id1 = await upload(original);
const first = (await getImportWithAccount(id1))!;
check(first.import.status === "pending", "status = pending");
check(first.account.product === "IKE", "account created from the file (IKE)");
check(
  first.import.summary.counts.cashNew === 106 && first.import.summary.counts.cashKnown === 0,
  "106 new operations, 0 known",
);
check(
  first.import.summary.counts.closedNew === 32 && first.import.summary.counts.openPositions === 16,
  "32 new closings, 16 open positions",
);
check(
  (await count(cashOperations)) === 0 && (await count(closedPositions)) === 0,
  "operations and closings tables are still empty",
);
const type = (
  await db.execute<{ t: string }>(
    sql`select jsonb_typeof(staged) as t from imports where id = ${id1}`,
  )
)[0].t;
check(type === "object", `staged is a jsonb object (not encoded text): ${type}`);
check(
  parseStaged(first.import.staged).cashOperations[0].occurredAt instanceof Date,
  "staged: dates restored as Date",
);
check(
  first.import.summary.checks.every((c) => c.ok),
  "sum checks saved in the summary and correct",
);

console.log("\n2) Approval");
const c1 = await confirmPendingImport(id1);
check(
  c1.ok && c1.inserted.cash === 106 && c1.inserted.closed === 32 && c1.inserted.open === 16,
  "added 106 / 32 / 16",
);
check(
  (await count(cashOperations)) === 106 &&
    (await count(closedPositions)) === 32 &&
    (await count(openPositions)) === 16,
  "table counts match",
);
const after1 = (await getImportWithAccount(id1))!;
check(
  after1.import.status === "confirmed" &&
    after1.import.staged === null &&
    after1.import.decidedAt !== null,
  "status confirmed, staged cleared",
);
const baseline = await fingerprint();

console.log("\n3) Uploading the same file again");
const id2 = await upload(original);
const second = (await getImportWithAccount(id2))!;
check(
  second.import.summary.counts.cashNew === 0 && second.import.summary.counts.closedNew === 0,
  "0 new operations and closings",
);
check(
  second.import.summary.counts.cashKnown === 106 && second.import.summary.counts.closedKnown === 32,
  "106 and 32 recognized as known",
);
check(second.import.summary.duplicateOf?.importId === id1, "file duplicate detected (SHA-256)");
const c2 = await confirmPendingImport(id2);
check(
  c2.ok && c2.inserted.cash === 0 && c2.inserted.closed === 0 && c2.inserted.open === 16,
  "approval adds only the open positions snapshot",
);
check(
  (await count(openPositions)) === 32 && (await count(cashOperations)) === 106,
  "2 open snapshots (32), operations unchanged (106)",
);
check((await fingerprint()) === baseline, "existing records untouched (fingerprint unchanged)");

console.log("\n4) Newer file: only new records, existing ones intact");
const newer = await mutate((wb) => {
  const cash = wb.getWorksheet("Cash Operations")!;
  cash.getCell("F6").value = 12345.67; // existing operation with a different amount: must be skipped
  cash.addRow([
    "IKE deposit",
    "",
    "",
    "",
    new Date("2026-12-09T10:00:00Z"),
    100,
    "9999999991",
    "test",
    "IKE",
    "",
  ]);
  const closed = wb.getWorksheet("Closed Positions")!;
  const values = (closed.getRow(6).values as unknown[]).slice(1);
  values[23] = 9000000001; // new Position ID
  values[8] = new Date("2026-12-09T10:00:00Z");
  closed.addRow(values);
});
const id3 = await upload(newer);
const third = (await getImportWithAccount(id3))!;
check(
  third.import.summary.counts.cashNew === 1 && third.import.summary.counts.closedNew === 1,
  "only 1 new operation and 1 new closing",
);
check(
  third.import.summary.counts.cashKnown === 106,
  "remaining 106 operations recognized as known (despite one of them having a changed amount)",
);
check(
  parseStaged(third.import.staged).cashOperations.length === 1,
  "staged contains only new records",
);
const c3 = await confirmPendingImport(id3);
check(c3.ok && c3.inserted.cash === 1 && c3.inserted.closed === 1, "added 1 / 1");
check(
  (await count(cashOperations)) === 107 && (await count(closedPositions)) === 33,
  "107 operations and 33 closings in total",
);
const changed = (
  await db.execute<{ amount: string }>(
    sql`select amount from cash_operations where amount = 12345.67`,
  )
).length;
check(changed === 0, "an operation with a changed amount did NOT overwrite the existing one");

console.log("\n5) Rejection");
const before = await fingerprint();
const openBefore = await count(openPositions);
const id4 = await upload(newer);
const rejected = await rejectPendingImport(id4);
const r4 = (await getImportWithAccount(id4))!;
check(
  rejected.ok && r4.import.status === "rejected" && r4.import.staged === null,
  "status rejected, staged cleared",
);
check(
  (await fingerprint()) === before && (await count(openPositions)) === openBefore,
  "rejection changes no data (operations, closings or open snapshots)",
);
check(!(await rejectPendingImport(id4)).ok, "rejecting again returns an error");
check(!(await confirmPendingImport(id4)).ok, "approving a rejected import returns an error");

console.log("\n6) Race: two simultaneous approvals");
const newest = await mutate((wb) => {
  wb.getWorksheet("Cash Operations")!.addRow([
    "IKE deposit",
    "",
    "",
    "",
    new Date("2026-12-09T11:00:00Z"),
    50,
    "9999999992",
    "race",
    "IKE",
    "",
  ]);
});
const id5 = await upload(newest);
const [a, b] = await Promise.all([confirmPendingImport(id5), confirmPendingImport(id5)]);
check([a, b].filter((r) => r.ok).length === 1, "exactly one approval goes through");
check((await count(cashOperations)) === 108, "operation added once (108)");

console.log("\n7) Data gap");
const gapFile = await mutate((wb) => {
  wb.getWorksheet("Cash Operations")!.getCell("B3").value = new Date("2027-02-01T00:00:00Z");
  wb.getWorksheet("Cash Operations")!.getCell("B4").value = new Date("2027-03-01T00:00:00Z");
});
const gap = (await getImportWithAccount(await upload(gapFile)))!;
check(
  gap.import.summary.gap !== null,
  "gap detected between the end of the previous range and the start of the file",
);
check(third.import.summary.gap === null, "overlapping ranges give no gap warning");

console.log("\n8) Latest imports and account uniqueness");
const last = await getLastImports();
check(last.length === 1 && last[0].product === "IKE", "one account in the “latest imports”");
check(
  (await db.select().from(accounts)).length === 1,
  "the same account number creates no duplicates",
);
check((await db.select().from(imports)).length === 6, "6 imports saved in total");

console.log("\n9) Several imports approved together: all or none");
const together = [await upload(original), await upload(original)];
const refused = await upload(original);
await rejectPendingImport(refused);
const snapshots = await count(openPositions);
check(!(await confirmPendingImports([...together, refused])).ok, "one decided import refuses all");
check(
  (await getImportWithAccount(together[0]))!.import.status === "pending" &&
    (await count(openPositions)) === snapshots,
  "nothing of the refused approval is kept",
);
check((await confirmPendingImports(together)).ok, "the pending ones are approved together");
check(
  (await getImportWithAccount(together[1]))!.import.status === "confirmed" &&
    (await count(openPositions)) > snapshots,
  "both confirmed and their snapshots saved",
);

console.log("\n10) Deleting imports");
await db.execute(
  sql`truncate table open_positions, closed_positions, cash_operations, imports, accounts restart identity cascade`,
);
const baseId = await upload(original);
await confirmPendingImport(baseId);
const state = async () =>
  [
    await fingerprint(),
    await count(cashOperations),
    await count(closedPositions),
    await count(openPositions),
  ].join();
const withBase = await state();
const laterId = await upload(newer);
await confirmPendingImport(laterId);
const waitingId = await upload(newer);
check(!(await deletePendingOrNewestImport(baseId)).ok, "an older approved import is refused");
check(
  (await getImportHistory()).find((i) => i.id === baseId)?.deletable === false,
  "and is marked as not deletable",
);
check((await deletePendingOrNewestImport(laterId)).ok, "the newest approved import is deleted");
check((await state()) === withBase, "the data is exactly as before that import");
check(
  (await getImportWithAccount(waitingId))!.import.status === "rejected",
  "the account's pending preview is rejected",
);
check((await getImportWithAccount(laterId)) === null, "the import itself is gone");
check((await deletePendingOrNewestImport(baseId)).ok, "then the older one can be deleted");
check(
  (await count(cashOperations)) === 0 &&
    (await count(closedPositions)) === 0 &&
    (await count(openPositions)) === 0,
  "no data is left",
);
const againId = await upload(original);
check(
  (await getImportWithAccount(againId))!.import.summary.counts.cashNew === 106,
  "the deleted file can be imported again",
);
check((await deletePendingOrNewestImport(againId)).ok, "a pending import can be deleted");

console.log(failures === 0 ? "\nAll checks passed." : `\nFailed checks: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
