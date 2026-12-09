// Weryfikacja przepływu importu (upload → podgląd → zatwierdzenie/odrzucenie) na prawdziwej bazie.
// UWAGA: skrypt zapisuje dane, więc działa wyłącznie na bazie, której nazwa kończy się na "_test".
//
//   docker exec xtb-tracker-db psql -U xtb -d postgres -c "create database xtb_tracker_test"
//   DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm db:migrate
//   DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm import:verify
import ExcelJS from "exceljs";
import { sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { db } from "@/lib/db/client";
import { accounts, cashOperations, closedPositions, imports, openPositions } from "@/lib/db/schema";
import {
  confirmPendingImport,
  createPendingImport,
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
  console.error("Odmowa: DATABASE_URL musi wskazywać bazę testową (nazwa kończy się na _test).");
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

console.log("Czyszczenie bazy testowej");
await db.execute(
  sql`truncate table open_positions, closed_positions, cash_operations, imports, accounts restart identity cascade`,
);

console.log("\n1) Pierwszy import: podgląd nic nie zapisuje");
const id1 = await upload(original);
const first = (await getImportWithAccount(id1))!;
check(first.import.status === "pending", "status = pending");
check(first.account.product === "IKE", "konto utworzone z pliku (IKE)");
check(
  first.import.summary.counts.cashNew === 106 && first.import.summary.counts.cashKnown === 0,
  "106 nowych operacji, 0 znanych",
);
check(
  first.import.summary.counts.closedNew === 32 && first.import.summary.counts.openPositions === 16,
  "32 nowe zamknięcia, 16 pozycji otwartych",
);
check(
  (await count(cashOperations)) === 0 && (await count(closedPositions)) === 0,
  "tabele operacji i zamknięć nadal puste",
);
const type = (
  await db.execute<{ t: string }>(
    sql`select jsonb_typeof(staged) as t from imports where id = ${id1}`,
  )
)[0].t;
check(type === "object", `staged jest obiektem jsonb (nie zakodowanym tekstem): ${type}`);
check(
  parseStaged(first.import.staged).cashOperations[0].occurredAt instanceof Date,
  "staged: daty odtwarzane jako Date",
);
check(
  first.import.summary.checks.every((c) => c.ok),
  "kontrole sum zapisane w podsumowaniu i poprawne",
);

console.log("\n2) Zatwierdzenie");
const c1 = await confirmPendingImport(id1);
check(
  c1.ok && c1.inserted.cash === 106 && c1.inserted.closed === 32 && c1.inserted.open === 16,
  "dodano 106 / 32 / 16",
);
check(
  (await count(cashOperations)) === 106 &&
    (await count(closedPositions)) === 32 &&
    (await count(openPositions)) === 16,
  "liczby w tabelach zgadzają się",
);
const after1 = (await getImportWithAccount(id1))!;
check(
  after1.import.status === "confirmed" &&
    after1.import.staged === null &&
    after1.import.decidedAt !== null,
  "status confirmed, staged wyczyszczony",
);
const baseline = await fingerprint();

console.log("\n3) Ponowne wgranie tego samego pliku");
const id2 = await upload(original);
const second = (await getImportWithAccount(id2))!;
check(
  second.import.summary.counts.cashNew === 0 && second.import.summary.counts.closedNew === 0,
  "0 nowych operacji i zamknięć",
);
check(
  second.import.summary.counts.cashKnown === 106 && second.import.summary.counts.closedKnown === 32,
  "106 i 32 rozpoznane jako znane",
);
check(second.import.summary.duplicateOf?.importId === id1, "wykryto duplikat pliku (SHA-256)");
const c2 = await confirmPendingImport(id2);
check(
  c2.ok && c2.inserted.cash === 0 && c2.inserted.closed === 0 && c2.inserted.open === 16,
  "zatwierdzenie dodaje tylko zrzut pozycji otwartych",
);
check(
  (await count(openPositions)) === 32 && (await count(cashOperations)) === 106,
  "2 zrzuty otwartych (32), operacje bez zmian (106)",
);
check((await fingerprint()) === baseline, "istniejące rekordy nietknięte (odcisk bez zmian)");

console.log("\n4) Nowszy plik: tylko nowe rekordy, istniejące nienaruszone");
const newer = await mutate((wb) => {
  const cash = wb.getWorksheet("Cash Operations")!;
  cash.getCell("F6").value = 12345.67; // istniejąca operacja z innym amount: ma zostać pominięta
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
  values[23] = 9000000001; // nowy Position ID
  values[8] = new Date("2026-12-09T10:00:00Z");
  closed.addRow(values);
});
const id3 = await upload(newer);
const third = (await getImportWithAccount(id3))!;
check(
  third.import.summary.counts.cashNew === 1 && third.import.summary.counts.closedNew === 1,
  "tylko 1 nowa operacja i 1 nowe zamknięcie",
);
check(
  third.import.summary.counts.cashKnown === 106,
  "pozostałe 106 operacji rozpoznanych jako znane (mimo zmienionej kwoty jednej z nich)",
);
check(
  parseStaged(third.import.staged).cashOperations.length === 1,
  "staged zawiera wyłącznie nowe rekordy",
);
const c3 = await confirmPendingImport(id3);
check(c3.ok && c3.inserted.cash === 1 && c3.inserted.closed === 1, "dodano 1 / 1");
check(
  (await count(cashOperations)) === 107 && (await count(closedPositions)) === 33,
  "łącznie 107 operacji i 33 zamknięcia",
);
const changed = (
  await db.execute<{ amount: string }>(
    sql`select amount from cash_operations where amount = 12345.67`,
  )
).length;
check(changed === 0, "operacja ze zmienionym amount NIE nadpisała istniejącej");

console.log("\n5) Odrzucenie");
const before = await fingerprint();
const openBefore = await count(openPositions);
const id4 = await upload(newer);
const rejected = await rejectPendingImport(id4);
const r4 = (await getImportWithAccount(id4))!;
check(
  rejected.ok && r4.import.status === "rejected" && r4.import.staged === null,
  "status rejected, staged wyczyszczony",
);
check(
  (await fingerprint()) === before && (await count(openPositions)) === openBefore,
  "odrzucenie nie zmienia żadnych danych (operacje, zamknięcia ani zrzuty otwartych)",
);
check(!(await rejectPendingImport(id4)).ok, "ponowne odrzucenie zwraca błąd");
check(!(await confirmPendingImport(id4)).ok, "zatwierdzenie odrzuconego importu zwraca błąd");

console.log("\n6) Wyścig: dwa równoczesne zatwierdzenia");
const newest = await mutate((wb) => {
  wb.getWorksheet("Cash Operations")!.addRow([
    "IKE deposit",
    "",
    "",
    "",
    new Date("2026-12-09T11:00:00Z"),
    50,
    "9999999992",
    "wyścig",
    "IKE",
    "",
  ]);
});
const id5 = await upload(newest);
const [a, b] = await Promise.all([confirmPendingImport(id5), confirmPendingImport(id5)]);
check([a, b].filter((r) => r.ok).length === 1, "dokładnie jedno zatwierdzenie przechodzi");
check((await count(cashOperations)) === 108, "operacja dodana raz (108)");

console.log("\n7) Luka w danych");
const gapFile = await mutate((wb) => {
  wb.getWorksheet("Cash Operations")!.getCell("B3").value = new Date("2027-02-01T00:00:00Z");
  wb.getWorksheet("Cash Operations")!.getCell("B4").value = new Date("2027-03-01T00:00:00Z");
});
const gap = (await getImportWithAccount(await upload(gapFile)))!;
check(
  gap.import.summary.gap !== null,
  "wykryto lukę między końcem poprzedniego zakresu a początkiem pliku",
);
check(third.import.summary.gap === null, "zachodzące zakresy nie dają ostrzeżenia o luce");

console.log("\n8) Ostatnie importy i unikalność kont");
const last = await getLastImports();
check(last.length === 1 && last[0].product === "IKE", "jedno konto w „ostatnich importach”");
check((await db.select().from(accounts)).length === 1, "ten sam numer konta nie tworzy duplikatów");
check((await db.select().from(imports)).length === 6, "zapisano 6 importów łącznie");

console.log(failures === 0 ? "\nWszystkie kontrole przeszły." : `\nNieudane kontrole: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
