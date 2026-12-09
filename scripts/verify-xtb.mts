// Weryfikacja parsera XTB na prawdziwych plikach z sample-data/ (lub podanych jako argumenty).
// Uruchomienie: pnpm xtb:verify [plik.xlsx ...]
// Kończy się kodem 1, jeśli jakakolwiek kontrola nie przejdzie. Nic nie zapisuje do bazy.
import { Decimal } from "decimal.js";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { partitionByKnownKeys } from "@/lib/xtb/dedup";
import { parseXtbFile } from "@/lib/xtb/parse";
import type { ParsedXtbFile } from "@/lib/xtb/types";

const files = process.argv.slice(2);
if (files.length === 0) {
  for (const name of readdirSync("sample-data").toSorted()) {
    if (name.endsWith(".xlsx")) files.push(join("sample-data", name));
  }
}
if (files.length === 0) {
  console.error("Brak plików .xlsx w sample-data/ i brak argumentów.");
  process.exit(1);
}

let failures = 0;
const fail = (message: string) => {
  failures++;
  console.log(`  ✗ ${message}`);
};
const pass = (message: string) => console.log(`  ✓ ${message}`);
const assert = (condition: boolean, message: string) => (condition ? pass(message) : fail(message));
const sum = (values: readonly string[]) => values.reduce((a, v) => a.plus(v), new Decimal(0));
const money = (d: Decimal) => d.toFixed(2);

const parsed: ParsedXtbFile[] = [];

for (const file of files) {
  const buffer = readFileSync(file);
  console.log(`\n=== ${basename(file)}`);
  const result = await parseXtbFile(buffer, basename(file));
  parsed.push(result);

  console.log(
    `  konto ${result.product} (${result.accountNo}), zakres ${result.dateFrom.toISOString().slice(0, 10)} → ${result.dateTo.toISOString().slice(0, 10)}, wycena ${result.exportedAt.toISOString().slice(0, 16)}Z`,
  );
  const kinds = new Map<string, number>();
  for (const op of result.cashOperations) kinds.set(op.kind, (kinds.get(op.kind) ?? 0) + 1);
  console.log(
    `  operacje: ${result.cashOperations.length} (${[...kinds].map(([k, n]) => `${k} ${n}`).join(", ")})`,
  );
  console.log(
    `  pozycje zamknięte: ${result.closedPositions.length}, otwarte: ${result.openPositions.length}`,
  );

  for (const check of result.checks) {
    if (check.expected === null)
      console.log(`  – pominięto: ${check.label} (brak wartości w pliku)`);
    else assert(check.ok, `${check.label} (${check.actual} vs ${check.expected})`);
  }
  for (const warning of result.warnings) {
    console.log(
      `  ! ${warning.sheet}${warning.row ? ` w.${warning.row}` : ""}: ${warning.message}`,
    );
  }
  assert(
    result.warnings.every((w) => !w.message.startsWith("Pominięto wiersz")),
    "żaden wiersz nie został pominięty jako błędny",
  );

  // Deduplikacja: klucze muszą być unikalne i stabilne, a ponowne parsowanie daje te same klucze.
  const closedKeys = result.closedPositions.map((r) => r.dedupKey);
  assert(new Set(closedKeys).size === closedKeys.length, "klucze pozycji zamkniętych są unikalne");
  const cashKeys = result.cashOperations.map((r) => r.xtbId);
  assert(new Set(cashKeys).size === cashKeys.length, "ID operacji gotówkowych są unikalne");
  const again = await parseXtbFile(buffer, basename(file));
  assert(
    JSON.stringify(again.closedPositions.map((r) => r.dedupKey)) === JSON.stringify(closedKeys),
    "ponowne parsowanie daje identyczne klucze",
  );
  const identical = closedKeys.filter((k) => !k.endsWith("|#0")).length;
  console.log(
    `  i  wiersze zamknięć identyczne z innym wierszem (numer wystąpienia > 0): ${identical}`,
  );

  // Symulacja kolejnego importu: wszystko znane => 0 nowych; połowa znana => reszta nowa.
  const all = new Set(closedKeys);
  assert(
    partitionByKnownKeys(result.closedPositions, (r) => r.dedupKey, all).fresh.length === 0,
    "ponowny import tego samego pliku: 0 nowych pozycji zamkniętych",
  );
  const half = new Set(closedKeys.slice(0, Math.floor(closedKeys.length / 2)));
  const split = partitionByKnownKeys(result.closedPositions, (r) => r.dedupKey, half);
  assert(
    split.known.length === half.size && split.fresh.length === closedKeys.length - half.size,
    "częściowo znane klucze: dzielimy dokładnie na znane i nowe",
  );
}

// Zależność z PLAN.md (sekcja 7): wartość − wpłaty = suma składników wyniku. Zachodzi, gdy pliki obejmują
// całą historię konta, bo saldo gotówki to suma wszystkich operacji. Sprawdzamy każde konto i sumę kont.
console.log(
  "\n=== Zależność: wartość − wpłaty = zrealizowany + niezrealizowany + dywidendy + odsetki + opłaty",
);
let allContributions = new Decimal(0);
let allProfit = new Decimal(0);
let allComponents = new Decimal(0);
for (const p of parsed) {
  const byKind = (...kinds: string[]) =>
    sum(p.cashOperations.filter((o) => kinds.includes(o.kind)).map((o) => o.amount));
  const contributions = byKind("deposit", "withdrawal");
  const cash = sum(p.cashOperations.map((o) => o.amount));
  const value = cash.plus(p.openValue);
  const profit = value.minus(contributions);
  const realized = sum(p.closedPositions.map((r) => r.profitLoss));
  const other = byKind("dividend", "interest", "fee", "tax", "other");
  const components = realized.plus(p.openProfit).plus(other);

  console.log(
    `  ${p.product}: wpłaty ${money(contributions)}, gotówka ${money(cash)}, wartość ${money(value)}, zysk ${money(profit)}`,
  );
  assert(
    profit.minus(components).abs().lte("0.01"),
    `${p.product}: zysk ${money(profit)} = składniki ${money(components)}`,
  );
  allContributions = allContributions.plus(contributions);
  allProfit = allProfit.plus(profit);
  allComponents = allComponents.plus(components);
}
console.log(
  `  RAZEM: wpłaty (netto, bez przelewów wewnętrznych) ${money(allContributions)}, zysk ${money(allProfit)}`,
);
assert(allProfit.minus(allComponents).abs().lte("0.01"), "suma kont: zysk = składniki");

// Przelewy między własnymi kontami muszą się znosić: wpłaty zewnętrzne ("Deposit") na koncie głównym
// równają się sumie dodatnich przelewów na IKE i IKZE (tylko gdy wgrano wszystkie trzy pliki).
const main = parsed.find((p) => p.product === "My Trades");
if (main) {
  const external = sum(
    main.cashOperations.filter((o) => o.rawType === "Deposit").map((o) => o.amount),
  );
  const transfersIn = sum(
    parsed
      .filter((p) => p !== main)
      .flatMap((p) => p.cashOperations.filter((o) => o.kind === "deposit").map((o) => o.amount)),
  );
  assert(
    external.eq(transfersIn),
    `wpłaty zewnętrzne na koncie głównym (${money(external)}) = przelewy na pozostałe konta (${money(transfersIn)})`,
  );
  assert(
    allContributions.eq(external),
    "wpłacono łącznie = wpłaty zewnętrzne (przelewy wewnętrzne się znoszą)",
  );
}

console.log(failures === 0 ? "\nWszystkie kontrole przeszły." : `\nNieudane kontrole: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
