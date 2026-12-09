// Verifies the portfolio logic (cycles, metrics, KPIs, queries). Part 1 runs on synthetic data without a database,
// part 2 on real files from sample-data/ through a test database (its name must end with "_test").
//
//   docker exec xtb-tracker-db psql -U xtb -d postgres -c "create database xtb_tracker_test"
//   DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm db:migrate
//   DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm portfolio:verify
import { Decimal } from "decimal.js";
import { sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/db/client";
import { confirmPendingImport, createPendingImport } from "@/lib/import/service";
import { buildPortfolio } from "@/lib/portfolio/build";
import { buildCycles } from "@/lib/portfolio/cycles";
import { inferCurrency } from "@/lib/portfolio/currency";
import { loadPortfolioInput } from "@/lib/portfolio/data";
import { computeKpis, percent } from "@/lib/portfolio/metrics";
import { buildStructure } from "@/lib/portfolio/structure";
import { buildPerformance } from "@/lib/portfolio/performance";
import { computeXirr } from "@/lib/portfolio/xirr";
import {
  compareCycles,
  normalizeSearch,
  parseInvestmentsQuery,
  queryInvestments,
} from "@/lib/portfolio/query";
import type { CashEventInput, PositionInput } from "@/lib/portfolio/types";
import { parseXtbFile } from "@/lib/xtb/parse";
import type { ParsedXtbFile } from "@/lib/xtb/types";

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
const eq = (a: Decimal.Value, b: Decimal.Value) => new Decimal(a).minus(b).abs().lte("0.005");
const sum = (values: readonly Decimal.Value[]) =>
  values.reduce<Decimal>((a, v) => a.plus(v), new Decimal(0));

// ======================================================================================================
console.log("Part 1: synthetic data");

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
let seq = 0;
function pos(
  open: number,
  close: number | null,
  overrides: Partial<PositionInput> = {},
): PositionInput {
  return {
    accountId: 1,
    accountProduct: "IKE",
    positionId: String(++seq),
    ticker: "X",
    instrumentName: "Instrument X",
    category: "ETF",
    openedAt: day(open),
    closedAt: close === null ? null : day(close),
    volume: "1",
    openPrice: "100",
    closePrice: "110",
    purchaseValue: "100.00",
    value: "110.00",
    costs: "0.00",
    ...overrides,
  };
}
const event = (
  at: number,
  kind: "dividend" | "fee",
  amount: string,
  overrides: Partial<CashEventInput> = {},
): CashEventInput => ({
  accountId: 1,
  ticker: "X",
  occurredAt: day(at),
  kind,
  amount,
  ...overrides,
});

console.log("\n1) Grouping positions into cycles");
let r = buildCycles([pos(1, 3), pos(10, 12)], []);
check(
  r.cycles.length === 2 && r.cycles.every((c) => c.status === "closed"),
  "disjoint positions create 2 cycles",
);
check(
  r.cycles.map((c) => c.cycleIndex).join() === "1,2" && r.cycles.every((c) => c.cycleCount === 2),
  "instrument cycle number and count (1/2, 2/2)",
);
r = buildCycles([pos(1, 5), pos(3, 8)], []);
check(
  r.cycles.length === 1 && r.cycles[0].closedAt?.getTime() === day(8).getTime(),
  "overlapping positions make 1 cycle, closed on day 8",
);
r = buildCycles([pos(1, 5), pos(5, 9)], []);
check(
  r.cycles.length === 1,
  "a position opened exactly when the previous one closed is the same cycle",
);
r = buildCycles([pos(1, 3), pos(10, null)], []);
check(
  r.cycles.length === 2 && r.cycles[0].status === "closed" && r.cycles[1].status === "open",
  "buying again after a full sale opens a new, open cycle",
);
check(r.cycles[1].closedAt === null, "an open cycle has no close date");
r = buildCycles([pos(1, null), pos(2, 3), pos(4, 6)], []);
check(
  r.cycles.length === 1 && r.cycles[0].status === "open",
  "an open position keeps the cycle open despite later closings",
);
check(r.cycles[0].transactions.length === 3, "the cycle contains all 3 transactions");
r = buildCycles([pos(1, 3), pos(1, 3, { accountId: 2, accountProduct: "IKZE" })], []);
check(r.cycles.length === 2, "the same ticker on two accounts gives separate cycles");
r = buildCycles([pos(3, 5), pos(1, 2)], []);
check(
  r.cycles[0].openedAt.getTime() === day(1).getTime(),
  "input in any order is sorted by open time",
);

console.log("\n2) Assigning dividends and fees");
r = buildCycles(
  [pos(10, 12), pos(20, 22)],
  [
    event(11, "dividend", "5.00"),
    event(15, "dividend", "7.00"),
    event(25, "dividend", "9.00"),
    event(2, "dividend", "1.00"),
  ],
);
const [c1, c2] = r.cycles;
check(
  c1.dividends.map((d) => d.amount).join() === "5.00,7.00,1.00" ||
    new Set(c1.dividends.map((d) => d.amount)).size === 3,
  "a payout during the cycle, after the close and before the first cycle goes to cycle 1",
);
check(
  c1.dividends.length === 3 && c2.dividends.length === 1 && c2.dividends[0].amount === "9.00",
  "a payout after the last cycle closes goes to it",
);
r = buildCycles(
  [pos(10, 12)],
  [
    event(11, "fee", "-0.50"),
    event(11, "dividend", "2.00", { ticker: null }),
    event(11, "dividend", "3.00", { ticker: "NIEZNANY" }),
  ],
);
check(
  r.cycles[0].fees.length === 1 && r.unassigned.length === 2,
  "fee assigned, and events without a ticker or with an unknown ticker are “unassigned”",
);

console.log("\n3) Cycle metrics");
r = buildCycles(
  [pos(1, 3, { purchaseValue: "100.00", value: "120.00", costs: "-1.00" })],
  [event(2, "dividend", "5.00"), event(2, "fee", "-0.50")],
);
const m = r.cycles[0].metrics;
check(
  m.invested === "100.00" && m.value === "120.00" && m.dividends === "5.00" && m.fees === "-1.50",
  "invested 100, value 120, dividends 5, fees −1.50 (commission −1 and SEC fee −0.50)",
);
check(
  m.profit === "23.50" && m.profitPercent === 23.5,
  "profit = 120 − 100 + 5 − 1.50 = 23.50 (23.5%)",
);
check(
  r.cycles[0].transactions[0].profit === "19.00" &&
    r.cycles[0].transactions[0].profitPercent === 19,
  "transaction result includes the commission (19.00, 19%)",
);
r = buildCycles([pos(1, 3, { purchaseValue: "0.00", value: "4.59" })], []);
check(
  r.cycles[0].metrics.profit === "4.59" && r.cycles[0].metrics.profitPercent === null,
  "purchase cost 0 (spinoff): profit 4.59, percent “—” (null)",
);
check(
  percent(1, 0) === null && percent(1, 3) === 33.33,
  "percent(): division by 0 gives null, rounding to 2 places",
);

console.log("\n3b) Prices and currency");
check(
  inferCurrency("AAPL.US", 3.9) === "USD" &&
    inferCurrency("PKN.PL", 1) === "PLN" &&
    inferCurrency("SAP.DE", 4.3) === "EUR",
  "currency from the symbol suffix: .US = USD, .PL = PLN, .DE = EUR",
);
check(
  inferCurrency("X.UK", 3.7) === "USD" &&
    inferCurrency("X.UK", 4.9) === "GBP" &&
    inferCurrency("X.UK", 0.048) === "GBX" &&
    inferCurrency("X.UK", null) === null,
  "London (.UK): USD / GBP / GBX by rate, unknown without a rate",
);
check(
  inferCurrency("BRAK", 1) === null && inferCurrency("X.ZZ", 1) === null,
  "unknown exchange or no suffix: no currency",
);
r = buildCycles(
  [
    pos(1, 3, {
      ticker: "A.US",
      openPrice: "25",
      closePrice: "30",
      purchaseValue: "100.00",
      volume: "1",
    }),
  ],
  [],
);
check(
  r.cycles[0].currency === "USD" &&
    r.cycles[0].transactions[0].openPrice === "25" &&
    r.cycles[0].transactions[0].closePrice === "30",
  "the cycle carries the currency and the buy and sell prices of its transactions",
);
r = buildCycles(
  [
    pos(1, 3, { ticker: "A.UK", purchaseValue: "0.00", openPrice: "10" }),
    pos(2, 4, { ticker: "A.UK", purchaseValue: "370.00", openPrice: "100", volume: "1" }),
  ],
  [],
);
check(
  r.cycles[0].currency === "USD",
  "currency from the first position with a computable rate (a position with cost 0 is skipped)",
);

console.log("\n4) KPIs");
const now = day(20);
const kpis = computeKpis(
  [
    {
      contributions: "1000.00",
      cash: "50.00",
      openValue: "1000.00",
      taxes: "-10.00",
      interest: "0.50",
      asOf: day(25),
    },
    {
      contributions: "0.00",
      cash: "0.00",
      openValue: "0.00",
      taxes: "0.00",
      interest: "0.00",
      asOf: now,
    },
  ],
  "40.00",
);
check(
  kpis.value === "1050.00" && kpis.cash === "50.00" && kpis.openValue === "1000.00",
  "portfolio value = cash + open positions",
);
check(
  kpis.profit === "60.00" && kpis.profitPercent === 6,
  "profit = 1050 − 1000 + 10 (tax added back) = 60 (6%)",
);
check(
  kpis.unallocated.total === "20.00" &&
    kpis.unallocated.interest === "0.50" &&
    kpis.unallocated.other === "19.50",
  "difference versus cycles (20) split into interest 0.50 and the rest 19.50",
);
check(kpis.asOf?.getTime() === now.getTime(), "“as of” is the oldest valuation date");
check(
  computeKpis(
    [
      {
        contributions: "0.00",
        cash: "0.00",
        openValue: "0.00",
        taxes: "0.00",
        interest: "0.00",
        asOf: now,
      },
    ],
    0,
  ).profitPercent === null,
  "no deposits: percent null",
);
check(computeKpis([], 0).asOf === null, "no accounts: asOf null");

console.log("\n4b) Money-weighted return (XIRR)");
const y0 = new Date(Date.UTC(2025, 0, 1));
const y1 = new Date(Date.UTC(2026, 0, 1));
check(
  computeXirr([{ occurredAt: y0, amount: "1000" }], "1100", y1) === 10,
  "1000 deposited, 1100 after a year: 10% per year",
);
check(
  computeXirr([{ occurredAt: y0, amount: "1000" }], "900", y1) === -10,
  "a loss gives a negative rate",
);
check(
  computeXirr(
    [
      { occurredAt: y0, amount: "1000" },
      { occurredAt: new Date(Date.UTC(2025, 6, 2)), amount: "1000" },
    ],
    "2100",
    y1,
  ) === 6.7,
  "a deposit made mid-year is weighted by time (100 gained on about 1500 invested on average: 6.7%)",
);
check(
  computeXirr(
    [
      { occurredAt: y0, amount: "1000" },
      { occurredAt: y0, amount: "500" },
      { occurredAt: y0, amount: "-500" },
    ],
    "1100",
    y1,
  ) === 10,
  "same-day transfers between accounts cancel out",
);
check(computeXirr([], "100", y1) === null, "no deposits: null");
check(
  computeXirr([{ occurredAt: y0, amount: "1000" }], "1100", new Date(Date.UTC(2025, 0, 10))) ===
    null,
  "history shorter than 30 days: null",
);
check(computeXirr([{ occurredAt: y0, amount: "1000" }], "0", y1) === null, "total loss: null");

console.log("\n4c) Ranking and yearly result");
{
  const perfCycles = buildCycles(
    [
      pos(1, 3, { ticker: "A", value: "150.00" }), // +50, closed in 2026
      pos(5, 8, { ticker: "B", value: "70.00" }), // −30
      pos(9, 12, { ticker: "C", value: "100.00" }), // 0: in neither list
      pos(20, null, { ticker: "D", value: "130.00" }), // +30 unrealized
      pos(1, 3, {
        ticker: "E",
        value: "100.00",
        purchaseValue: "100.00",
        closedAt: new Date(Date.UTC(2025, 5, 1)),
        openedAt: new Date(Date.UTC(2025, 0, 1)),
      }), // 0, closed in 2025
    ],
    [event(4, "dividend", "10.00", { ticker: "A" }), event(6, "fee", "-2.00", { ticker: "B" })],
  ).cycles;
  const perf = buildPerformance(perfCycles);
  check(
    perf.best.map((c) => c.ticker).join() === "A,D",
    "best: only profitable cycles, highest first",
  );
  check(perf.worst.map((c) => c.ticker).join() === "B", "worst: only losing cycles");
  const y2026 = perf.years.find((y) => y.year === 2026)!;
  check(
    y2026.trades === "20.00" &&
      y2026.dividends === "10.00" &&
      y2026.fees === "-2.00" &&
      y2026.total === "28.00",
    "2026: trades 50 − 30 + 0, dividend 10, fee −2 = 28",
  );
  check(perf.years.map((y) => y.year).join() === "2026,2025", "years sorted newest first");
  check(perf.unrealized === "30.00", "open positions are reported as unrealized");
  check(
    eq(
      sum(perf.years.map((y) => y.total)).plus(perf.unrealized),
      sum(perfCycles.map((c) => c.metrics.profit)),
    ),
    "yearly results plus unrealized equal the sum of cycle profits",
  );
}

console.log("\n4d) Portfolio structure");
{
  const cs = buildCycles(
    [
      pos(1, null, { ticker: "A", category: "STOCK", value: "600.00" }),
      pos(2, null, { ticker: "A", category: "STOCK", value: "100.00", accountId: 2 }),
      pos(3, null, { ticker: "B", category: "ETF", value: "200.00" }),
      pos(4, 5, { ticker: "C", category: "STOCK", value: "999.00" }), // closed: not held
    ],
    [],
  ).cycles;
  const st = buildStructure(cs, "100.00")!;
  check(st.total === "1000.00", "total = open positions 900 + cash 100");
  check(
    st.instruments.map((i) => `${i.ticker}:${i.share}`).join() === "A:70,B:20",
    "instruments aggregated over accounts and sorted (A 700, B 200 of 1000)",
  );
  check(
    st.classes.map((c) => `${c.assetClass}:${c.share}`).join() === "stock:70,etf:20,cash:10",
    "asset classes: stocks 70%, ETF 20%, cash 10%",
  );
  check(buildStructure(cs, "-50.00")!.total === "900.00", "negative cash is not a holding");
  check(buildStructure([], "0.00") === null, "nothing held: null");
}

console.log("\n5) Queries");
check(
  normalizeSearch("Łódź Żółć") === "lodz zolc",
  "search normalization removes Polish characters (ł, ó, ź, ż, ć)",
);
const q = parseInvestmentsQuery({
  status: "bogus",
  q: "  vwce ",
  page: "-3",
  size: "7",
  account: "abc",
});
check(
  q.status === "all" &&
    q.search === "vwce" &&
    q.page === 1 &&
    q.pageSize === 15 &&
    q.accountId === null,
  "invalid URL parameters fall back to defaults",
);
check(
  parseInvestmentsQuery({ size: "100", page: "4", status: "open", account: "2" }).pageSize === 100,
  "valid parameters are preserved",
);
const many = buildCycles(
  Array.from({ length: 60 }, (_, i) =>
    pos(1 + i * 4, 2 + i * 4, {
      ticker: `T${String(i).padStart(2, "0")}`,
      instrumentName: `Spółka ${i}`,
    }),
  ),
  [],
).cycles;
let page = queryInvestments(many, parseInvestmentsQuery({}));
check(
  page.rows.length === 15 && page.total === 60 && page.pageCount === 4 && page.page === 1,
  "default 15 per page, 60 rows is 4 pages",
);
page = queryInvestments(many, parseInvestmentsQuery({ page: "99", size: "50" }));
check(
  page.page === 2 && page.rows.length === 10,
  "a too-large page number goes to the last (2), and size 50 gives 10 rows",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "spółka 5" })).total === 11,
  "search by name: “spółka 5” = 5 and 50-59 (11 rows)",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "SPOLKA 5" })).total === 11,
  "search ignores letter case and Polish characters",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "t07" })).rows[0]?.ticker === "T07",
  "search by ticker",
);
const mixed = buildCycles(
  [
    pos(1, 2, { ticker: "OLD" }),
    pos(5, 6, { ticker: "NEWER" }),
    pos(3, null, { ticker: "OPEN1" }),
    pos(8, null, { ticker: "OPEN2" }),
  ],
  [],
).cycles;
check(
  queryInvestments(mixed, parseInvestmentsQuery({}))
    .rows.map((c) => c.ticker)
    .join() === "OPEN2,OPEN1,NEWER,OLD",
  "order: open (by latest transaction), then closed (by latest close)",
);
const counts = queryInvestments(mixed, parseInvestmentsQuery({ status: "open" })).counts;
check(
  counts.all === 4 && counts.open === 2 && counts.closed === 2,
  "status counts do not depend on the selected status filter",
);
check(
  queryInvestments(mixed, parseInvestmentsQuery({ status: "closed" }))
    .rows.map((c) => c.ticker)
    .join() === "NEWER,OLD",
  "“closed” filter",
);

// ======================================================================================================
console.log("\nPart 2: real files through the test database");

const files = readdirSync("sample-data")
  .filter((f) => f.endsWith(".xlsx"))
  .toSorted();
if (files.length === 0) {
  console.error("No files in sample-data/.");
  process.exit(1);
}
const buffers = files.map((f) => ({ name: f, data: readFileSync(join("sample-data", f)) }));
const parsed: ParsedXtbFile[] = await Promise.all(buffers.map((b) => parseXtbFile(b.data, b.name)));
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

await db.execute(
  sql`truncate table open_positions, closed_positions, cash_operations, imports, accounts restart identity cascade`,
);
for (const b of buffers) {
  const id = await createPendingImport(await parseXtbFile(b.data, b.name), sha(b.data));
  const confirmed = await confirmPendingImport(id);
  if (!confirmed.ok) throw new Error(confirmed.error.key);
}

console.log("\n6) Cycles and KPIs from real data");
let portfolio = buildPortfolio(await loadPortfolioInput());
const ike = portfolio.accounts.find((a) => a.product === "IKE");
const ikze = portfolio.accounts.find((a) => a.product === "IKZE");
const main = portfolio.accounts.find((a) => a.product === "My Trades");
check(
  portfolio.accounts.map((a) => a.product).join() === "IKE,IKZE,My Trades",
  "accounts sorted: IKE, IKZE, then the rest",
);
const cyclesOf = (id?: number) => portfolio.cycles.filter((c) => c.accountId === id);
check(
  cyclesOf(ike?.id).length === 10 &&
    cyclesOf(ike?.id).filter((c) => c.status === "open").length === 2,
  "IKE: 10 cycles, 2 of them open",
);
check(
  cyclesOf(ikze?.id).length === 32 &&
    cyclesOf(ikze?.id).filter((c) => c.status === "open").length === 2,
  "IKZE: 32 cycles, 2 of them open",
);
const expectedTransactions = parsed.reduce(
  (n, p) => n + p.closedPositions.length + p.openPositions.length,
  0,
);
check(
  portfolio.cycles.reduce((n, c) => n + c.transactions.length, 0) === expectedTransactions,
  `all transactions (${expectedTransactions} = closings + open positions) are in cycles, none lost or duplicated`,
);
check(
  portfolio.cycles.every((c) =>
    eq(
      c.metrics.profit,
      new Decimal(c.metrics.value)
        .minus(c.metrics.invested)
        .plus(c.metrics.dividends)
        .plus(c.metrics.fees),
    ),
  ),
  "for each cycle: profit = value − invested + dividends + fees",
);
check(
  portfolio.cycles.every((c) =>
    eq(
      c.metrics.profit,
      sum(c.transactions.map((t) => t.profit))
        .plus(c.metrics.dividends)
        .plus(sum(c.fees.map((f) => f.amount))),
    ),
  ),
  "for each cycle: profit = Σ transaction results + dividends + cash fees",
);

const parsedOf = (product: string) => parsed.find((p) => p.product === product)!;
const ops = (product: string, ...kinds: string[]) =>
  parsedOf(product)
    .cashOperations.filter((o) => kinds.includes(o.kind))
    .map((o) => o.amount);

for (const account of [ike, ikze]) {
  if (!account) continue;
  const kpi = portfolio.kpis.byAccount[account.id];
  const p = parsedOf(account.product);
  const cash = sum(p.cashOperations.map((o) => o.amount));
  check(
    eq(kpi.cash, cash) && eq(kpi.value, cash.plus(p.openValue)),
    `${account.product}: cash and portfolio value match the file`,
  );
  check(
    eq(kpi.contributions, sum(ops(account.product, "deposit", "withdrawal"))),
    `${account.product}: deposited matches the operations`,
  );
  check(
    eq(kpi.profit, new Decimal(kpi.value).minus(kpi.contributions)),
    `${account.product}: profit = value − deposits`,
  );
  check(
    eq(kpi.unallocated.interest, sum(ops(account.product, "interest"))),
    `${account.product}: interest in the unassigned part`,
  );
  check(
    eq(kpi.unallocated.other, 0),
    `${account.product}: portfolio result = Σ cycles + interest (rest ${kpi.unallocated.other})`,
  );
  check(
    eq(
      sum(cyclesOf(account.id).flatMap((c) => c.dividends.map((d) => d.amount))),
      sum(ops(account.product, "dividend")),
    ),
    `${account.product}: all dividends assigned to cycles`,
  );
}
const all = portfolio.kpis.all;
const externalDeposits = sum(
  parsedOf("My Trades")
    .cashOperations.filter((o) => o.rawType === "Deposit")
    .map((o) => o.amount),
);
check(
  eq(all.contributions, externalDeposits),
  `total deposited (${all.contributions}) = external deposits, internal transfers cancel out`,
);
check(
  eq(all.profit, sum(Object.values(portfolio.kpis.byAccount).map((k) => k.profit))) &&
    eq(all.value, sum(Object.values(portfolio.kpis.byAccount).map((k) => k.value))),
  "sum of accounts = sum of the individual accounts' KPIs",
);
check(
  main !== undefined && eq(portfolio.kpis.byAccount[main.id].value, 0),
  "the main account is pass-through (value 0)",
);
check(
  all.asOf?.getTime() === Math.min(...parsed.map((p) => p.exportedAt.getTime())),
  "“as of” = oldest valuation date",
);
console.log(
  `  i  deposited ${all.contributions}, value ${all.value}, profit ${all.profit} (${all.profitPercent}%), unassigned ${all.unallocated.total}`,
);

const currencies = new Map<string, Set<string>>();
for (const c of portfolio.cycles) {
  const suffix = c.ticker.split(".").pop()!;
  (currencies.get(suffix) ?? currencies.set(suffix, new Set()).get(suffix)!).add(
    String(c.currency),
  );
}
const summary = [...currencies].map(([k, v]) => `${k}→${[...v].join("/")}`).join(", ");
check(
  portfolio.cycles.every((c) => c.currency !== null),
  `every instrument has an inferred currency (${summary})`,
);
check(
  portfolio.cycles.filter((c) => c.ticker.endsWith(".US")).every((c) => c.currency === "USD") &&
    portfolio.cycles.filter((c) => c.ticker.endsWith(".PL")).every((c) => c.currency === "PLN"),
  ".US is always USD, and .PL always PLN",
);
const expectedPrices = new Set(
  parsed.flatMap((p) =>
    [...p.closedPositions, ...p.openPositions].map((x) => String(Number(x.openPrice))),
  ),
);
check(
  portfolio.cycles
    .flatMap((c) => c.transactions)
    .every((t) => expectedPrices.has(String(Number(t.openPrice)))),
  "transaction buy prices come straight from the file",
);

console.log("\n7) Order, filters and pagination on real cycles");
const ordered = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ size: "100" })).rows;
check(ordered.length === 42, "42 cycles in total");
check(
  ordered.every((c, i) => i === 0 || compareCycles(ordered[i - 1], c) <= 0),
  "the list is sorted by the rule (open, then closed from the latest close)",
);
const firstClosed = ordered.findIndex((c) => c.status === "closed");
check(
  ordered.slice(0, firstClosed).every((c) => c.status === "open") &&
    ordered.slice(firstClosed).every((c) => c.status === "closed"),
  "all open ones come before the closed ones",
);
const closedDates = ordered.slice(firstClosed).map((c) => c.closedAt!.getTime());
check(
  closedDates.every((d, i) => i === 0 || closedDates[i - 1] >= d),
  "closed: from the latest to the longest closed",
);
const p1 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({}));
const p2 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ page: "2" }));
const p3 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ page: "3" }));
check(
  p1.rows.length === 15 && p2.rows.length === 15 && p1.pageCount === 3,
  "default 15 per page: 15 + 15 + 12",
);
check(
  p3.rows.length === 12 &&
    new Set([...p1.rows, ...p2.rows, ...p3.rows].map((c) => c.id)).size === 42,
  "pages do not repeat rows",
);
check(
  queryInvestments(portfolio.cycles, parseInvestmentsQuery({ account: String(ike?.id) })).total ===
    10,
  "IKE account filter: 10",
);
check(
  queryInvestments(portfolio.cycles, parseInvestmentsQuery({ status: "open" })).total === 4,
  "“open” filter: 4",
);
const sample = portfolio.cycles[0];
const hits = queryInvestments(
  portfolio.cycles,
  parseInvestmentsQuery({ q: sample.ticker.slice(0, 3).toLowerCase(), size: "100" }),
);
check(
  hits.rows.length >= 1 &&
    hits.rows.every((c) =>
      normalizeSearch(`${c.ticker} ${c.instrumentName}`).includes(
        normalizeSearch(sample.ticker.slice(0, 3)),
      ),
    ),
  `search “${sample.ticker.slice(0, 3).toLowerCase()}” returns only matching (${hits.rows.length})`,
);

console.log("\n8) Open positions come only from the latest snapshot");
const ikeFile = buffers.find((b) => b.name.startsWith("IKE"))!;
async function mutate(fn: (sheet: ExcelJS.Worksheet) => void): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(ikeFile.data as never);
  fn(wb.getWorksheet("Open Positions")!);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const ikeBefore = portfolio.kpis.byAccount[ike!.id];
const newerFile = await mutate((s) => {
  s.getCell("B3").value = new Date(parsedOf("IKE").exportedAt.getTime() + 24 * 3600 * 1000);
  s.getCell("C5").value = Number(parsedOf("IKE").openValue) + 1000;
});
const newerId = await createPendingImport(
  await parseXtbFile(newerFile, "newer.xlsx"),
  sha(newerFile),
);
await confirmPendingImport(newerId);
portfolio = buildPortfolio(await loadPortfolioInput());
const afterNewer = portfolio.kpis.byAccount[ike!.id];
check(
  eq(afterNewer.openValue, new Decimal(ikeBefore.openValue).plus(1000)),
  "a newer snapshot changes the value of open positions (+1000)",
);
check(
  cyclesOf(ike!.id)
    .flatMap((c) => c.transactions)
    .filter((t) => t.closedAt === null).length === parsedOf("IKE").openPositions.length,
  "open positions are not duplicated by an older snapshot",
);
const olderId = await createPendingImport(
  await parseXtbFile(ikeFile.data, "older.xlsx"),
  sha(ikeFile.data),
);
await confirmPendingImport(olderId);
portfolio = buildPortfolio(await loadPortfolioInput());
check(
  eq(portfolio.kpis.byAccount[ike!.id].openValue, afterNewer.openValue),
  "uploading an older file does not roll back the valuation",
);
check(portfolio.cycles.length === 42, "cycle count unchanged after the extra snapshots");

console.log(failures === 0 ? "\nAll checks passed." : `\nFailed checks: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
