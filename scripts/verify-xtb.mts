// Verifies the XTB parser on real files from sample-data/ (or files passed as arguments).
// Run: pnpm xtb:verify [file.xlsx ...]
// Exits with code 1 if any check fails. Writes nothing to the database.
import { Decimal } from "decimal.js";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { findClosedAccounts } from "@/lib/portfolio/closed-accounts";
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
  console.error("No .xlsx files in sample-data/ and no arguments.");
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
    `  account ${result.product} (${result.accountNo}), range ${result.dateFrom.toISOString().slice(0, 10)} → ${result.dateTo.toISOString().slice(0, 10)}, valuation ${result.exportedAt.toISOString().slice(0, 16)}Z`,
  );
  const kinds = new Map<string, number>();
  for (const op of result.cashOperations) kinds.set(op.kind, (kinds.get(op.kind) ?? 0) + 1);
  console.log(
    `  operations: ${result.cashOperations.length} (${[...kinds].map(([k, n]) => `${k} ${n}`).join(", ")})`,
  );
  console.log(
    `  closed positions: ${result.closedPositions.length}, open: ${result.openPositions.length}`,
  );

  for (const check of result.checks) {
    if (check.expected === null) console.log(`  – skipped: ${check.id} (no value in the file)`);
    else assert(check.ok, `${check.id} (${check.actual} vs ${check.expected})`);
  }
  for (const warning of result.warnings) {
    console.log(
      `  ! ${warning.sheet}${warning.row ? ` row ${warning.row}` : ""}: ${warning.code} ${JSON.stringify(warning.values ?? {})}`,
    );
  }
  assert(
    result.warnings.every((w) => w.code !== "rowSkipped"),
    "no row was skipped as invalid",
  );

  // Deduplication: keys must be unique and stable, and parsing again yields the same keys.
  const closedKeys = result.closedPositions.map((r) => r.dedupKey);
  assert(new Set(closedKeys).size === closedKeys.length, "closed position keys are unique");
  const cashKeys = result.cashOperations.map((r) => r.xtbId);
  assert(new Set(cashKeys).size === cashKeys.length, "cash operation IDs are unique");
  const again = await parseXtbFile(buffer, basename(file));
  assert(
    JSON.stringify(again.closedPositions.map((r) => r.dedupKey)) === JSON.stringify(closedKeys),
    "parsing again gives identical keys",
  );
  const identical = closedKeys.filter((k) => !k.endsWith("|#0")).length;
  console.log(`  i  closing rows identical to another row (occurrence number > 0): ${identical}`);

  // Simulating the next import: everything known => 0 new; half known => the rest new.
  const all = new Set(closedKeys);
  assert(
    partitionByKnownKeys(result.closedPositions, (r) => r.dedupKey, all).fresh.length === 0,
    "importing the same file again: 0 new closed positions",
  );
  const half = new Set(closedKeys.slice(0, Math.floor(closedKeys.length / 2)));
  const split = partitionByKnownKeys(result.closedPositions, (r) => r.dedupKey, half);
  assert(
    split.known.length === half.size && split.fresh.length === closedKeys.length - half.size,
    "partially known keys: split exactly into known and new",
  );
}

// Relation from PLAN.md (section 7): value − deposits = sum of the profit components. It holds when the files cover
// the account's whole history, because the cash balance is the sum of all operations. We check each account and the total.
console.log(
  "\n=== Relation: value − deposits = realized + unrealized + dividends + interest + fees",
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
    `  ${p.product}: deposits ${money(contributions)}, cash ${money(cash)}, value ${money(value)}, profit ${money(profit)}`,
  );
  assert(
    profit.minus(components).abs().lte("0.01"),
    `${p.product}: profit ${money(profit)} = components ${money(components)}`,
  );
  allContributions = allContributions.plus(contributions);
  allProfit = allProfit.plus(profit);
  allComponents = allComponents.plus(components);
}
console.log(
  `  TOTAL: deposits (net, without internal transfers) ${money(allContributions)}, profit ${money(allProfit)}`,
);
assert(allProfit.minus(allComponents).abs().lte("0.01"), "sum of accounts: profit = components");

// Transfers between own accounts must cancel out: external deposits ("Deposit") on the main account
// equal what went to IKE and IKZE, net of what came back. A closed account may have no file: then it is counted
// from the transfers on the other accounts.
const main = parsed.find((p) => p.product === "My Trades");
if (main) {
  const external = sum(
    main.cashOperations.filter((o) => o.rawType === "Deposit").map((o) => o.amount),
  );
  const closed = findClosedAccounts(
    new Set(parsed.map((p) => p.product)),
    parsed.flatMap((p, accountId) => p.cashOperations.map((o) => ({ ...o, accountId }))),
  );
  for (const account of closed) {
    console.log(`  i  closed ${account.product} without a file: ${account.net} did not come back`);
    allContributions = allContributions.plus(account.net);
  }
  const transfersIn = sum([
    ...parsed
      .filter((p) => p !== main)
      .flatMap((p) => p.cashOperations.filter((o) => o.kind === "deposit").map((o) => o.amount)),
    ...closed.map((a) => a.net),
  ]);
  assert(
    external.eq(transfersIn),
    `external deposits on the main account (${money(external)}) = transfers to the other accounts (${money(transfersIn)})`,
  );
  assert(
    allContributions.eq(external),
    "total deposited = external deposits (internal transfers cancel out)",
  );
}

console.log(failures === 0 ? "\nAll checks passed." : `\nFailed checks: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
