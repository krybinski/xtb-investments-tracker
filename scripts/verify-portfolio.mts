// Weryfikacja logiki portfela (cykle, metryki, KPI, zapytania). Część 1 działa na danych syntetycznych bez bazy,
// część 2 na prawdziwych plikach z sample-data/ przez bazę testową (nazwa musi kończyć się na "_test").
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
  console.error("Odmowa: DATABASE_URL musi wskazywać bazę testową (nazwa kończy się na _test).");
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
console.log("Część 1: dane syntetyczne");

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

console.log("\n1) Grupowanie pozycji w cykle");
let r = buildCycles([pos(1, 3), pos(10, 12)], []);
check(
  r.cycles.length === 2 && r.cycles.every((c) => c.status === "closed"),
  "pozycje rozłączne tworzą 2 cykle",
);
check(
  r.cycles.map((c) => c.cycleIndex).join() === "1,2" && r.cycles.every((c) => c.cycleCount === 2),
  "numer i liczba cykli instrumentu (1/2, 2/2)",
);
r = buildCycles([pos(1, 5), pos(3, 8)], []);
check(
  r.cycles.length === 1 && r.cycles[0].closedAt?.getTime() === day(8).getTime(),
  "nakładające się pozycje to 1 cykl zamknięty w dniu 8",
);
r = buildCycles([pos(1, 5), pos(5, 9)], []);
check(
  r.cycles.length === 1,
  "pozycja otwarta równo w chwili zamknięcia poprzedniej to ten sam cykl",
);
r = buildCycles([pos(1, 3), pos(10, null)], []);
check(
  r.cycles.length === 2 && r.cycles[0].status === "closed" && r.cycles[1].status === "open",
  "ponowny zakup po pełnej sprzedaży otwiera nowy, otwarty cykl",
);
check(r.cycles[1].closedAt === null, "cykl otwarty nie ma daty zamknięcia");
r = buildCycles([pos(1, null), pos(2, 3), pos(4, 6)], []);
check(
  r.cycles.length === 1 && r.cycles[0].status === "open",
  "pozycja otwarta utrzymuje cykl otwarty mimo późniejszych zamknięć",
);
check(r.cycles[0].transactions.length === 3, "cykl zawiera wszystkie 3 transakcje");
r = buildCycles([pos(1, 3), pos(1, 3, { accountId: 2, accountProduct: "IKZE" })], []);
check(r.cycles.length === 2, "ten sam ticker na dwóch kontach to osobne cykle");
r = buildCycles([pos(3, 5), pos(1, 2)], []);
check(
  r.cycles[0].openedAt.getTime() === day(1).getTime(),
  "wejście w dowolnej kolejności jest sortowane po otwarciu",
);

console.log("\n2) Przypisywanie dywidend i opłat");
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
  "wypłata w trakcie cyklu, po zamknięciu i przed pierwszym cyklem trafiają do cyklu 1",
);
check(
  c1.dividends.length === 3 && c2.dividends.length === 1 && c2.dividends[0].amount === "9.00",
  "wypłata po zamknięciu ostatniego cyklu trafia do niego",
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
  "opłata przypisana, a zdarzenia bez tickera i z nieznanym tickerem to „nieprzypisane”",
);

console.log("\n3) Metryki cyklu");
r = buildCycles(
  [pos(1, 3, { purchaseValue: "100.00", value: "120.00", costs: "-1.00" })],
  [event(2, "dividend", "5.00"), event(2, "fee", "-0.50")],
);
const m = r.cycles[0].metrics;
check(
  m.invested === "100.00" && m.value === "120.00" && m.dividends === "5.00" && m.fees === "-1.50",
  "zainwestowano 100, wartość 120, dywidendy 5, opłaty −1,50 (prowizja −1 i SEC fee −0,50)",
);
check(
  m.profit === "23.50" && m.profitPercent === 23.5,
  "zysk = 120 − 100 + 5 − 1,50 = 23,50 (23,5%)",
);
check(
  r.cycles[0].transactions[0].profit === "19.00" &&
    r.cycles[0].transactions[0].profitPercent === 19,
  "wynik transakcji uwzględnia prowizję (19,00, 19%)",
);
r = buildCycles([pos(1, 3, { purchaseValue: "0.00", value: "4.59" })], []);
check(
  r.cycles[0].metrics.profit === "4.59" && r.cycles[0].metrics.profitPercent === null,
  "koszt zakupu 0 (spinoff): zysk 4,59, procent „—” (null)",
);
check(
  percent(1, 0) === null && percent(1, 3) === 33.33,
  "percent(): dzielenie przez 0 daje null, zaokrąglenie do 2 miejsc",
);

console.log("\n3b) Ceny i waluta");
check(
  inferCurrency("AAPL.US", 3.9) === "USD" &&
    inferCurrency("PKN.PL", 1) === "PLN" &&
    inferCurrency("SAP.DE", 4.3) === "EUR",
  "waluta z końcówki symbolu: .US = USD, .PL = PLN, .DE = EUR",
);
check(
  inferCurrency("X.UK", 3.7) === "USD" &&
    inferCurrency("X.UK", 4.9) === "GBP" &&
    inferCurrency("X.UK", 0.048) === "GBX" &&
    inferCurrency("X.UK", null) === null,
  "Londyn (.UK): USD / GBP / GBX wg przelicznika, bez przelicznika nieznana",
);
check(
  inferCurrency("BRAK", 1) === null && inferCurrency("X.ZZ", 1) === null,
  "nieznana giełda lub brak końcówki: bez waluty",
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
  "cykl niesie walutę oraz ceny kupna i sprzedaży transakcji",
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
  "waluta z pierwszej pozycji z policzalnym przelicznikiem (pozycja z kosztem 0 jest pomijana)",
);

console.log("\n4) KPI");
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
  "wartość portfela = gotówka + pozycje otwarte",
);
check(
  kpis.profit === "60.00" && kpis.profitPercent === 6,
  "zysk = 1050 − 1000 + 10 (podatek dodany z powrotem) = 60 (6%)",
);
check(
  kpis.unallocated.total === "20.00" &&
    kpis.unallocated.interest === "0.50" &&
    kpis.unallocated.other === "19.50",
  "różnica względem cykli (20) rozbita na odsetki 0,50 i resztę 19,50",
);
check(kpis.asOf?.getTime() === now.getTime(), "„stan na” to najstarsza data wyceny");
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
  "brak wpłat: procent null",
);
check(computeKpis([], 0).asOf === null, "brak kont: asOf null");

console.log("\n5) Zapytania");
check(
  normalizeSearch("Łódź Żółć") === "lodz zolc",
  "normalizacja wyszukiwania usuwa polskie znaki (ł, ó, ź, ż, ć)",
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
  "nieprawidłowe parametry URL wracają do wartości domyślnych",
);
check(
  parseInvestmentsQuery({ size: "100", page: "4", status: "open", account: "2" }).pageSize === 100,
  "poprawne parametry są zachowane",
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
  "domyślnie 15 na stronie, 60 wierszy to 4 strony",
);
page = queryInvestments(many, parseInvestmentsQuery({ page: "99", size: "50" }));
check(
  page.page === 2 && page.rows.length === 10,
  "za duży numer strony przechodzi na ostatnią (2), a rozmiar 50 daje 10 wierszy",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "spółka 5" })).total === 11,
  "wyszukiwanie po nazwie: „spółka 5” = 5 i 50-59 (11 wierszy)",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "SPOLKA 5" })).total === 11,
  "wyszukiwanie bez rozróżniania wielkości liter i polskich znaków",
);
check(
  queryInvestments(many, parseInvestmentsQuery({ q: "t07" })).rows[0]?.ticker === "T07",
  "wyszukiwanie po tickerze",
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
  "kolejność: otwarte (od najnowszej transakcji), potem zamknięte (od najnowszego zamknięcia)",
);
const counts = queryInvestments(mixed, parseInvestmentsQuery({ status: "open" })).counts;
check(
  counts.all === 4 && counts.open === 2 && counts.closed === 2,
  "liczniki statusów nie zależą od wybranego filtra statusu",
);
check(
  queryInvestments(mixed, parseInvestmentsQuery({ status: "closed" }))
    .rows.map((c) => c.ticker)
    .join() === "NEWER,OLD",
  "filtr „zamknięte”",
);

// ======================================================================================================
console.log("\nCzęść 2: prawdziwe pliki przez bazę testową");

const files = readdirSync("sample-data")
  .filter((f) => f.endsWith(".xlsx"))
  .toSorted();
if (files.length === 0) {
  console.error("Brak plików w sample-data/.");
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
  if (!confirmed.ok) throw new Error(confirmed.error);
}

console.log("\n6) Cykle i KPI z prawdziwych danych");
let portfolio = buildPortfolio(await loadPortfolioInput());
const ike = portfolio.accounts.find((a) => a.product === "IKE");
const ikze = portfolio.accounts.find((a) => a.product === "IKZE");
const main = portfolio.accounts.find((a) => a.product === "My Trades");
check(
  portfolio.accounts.map((a) => a.product).join() === "IKE,IKZE,My Trades",
  "konta posortowane: IKE, IKZE, potem pozostałe",
);
const cyclesOf = (id?: number) => portfolio.cycles.filter((c) => c.accountId === id);
check(
  cyclesOf(ike?.id).length === 10 &&
    cyclesOf(ike?.id).filter((c) => c.status === "open").length === 2,
  "IKE: 10 cykli, w tym 2 otwarte",
);
check(
  cyclesOf(ikze?.id).length === 32 &&
    cyclesOf(ikze?.id).filter((c) => c.status === "open").length === 2,
  "IKZE: 32 cykle, w tym 2 otwarte",
);
const expectedTransactions = parsed.reduce(
  (n, p) => n + p.closedPositions.length + p.openPositions.length,
  0,
);
check(
  portfolio.cycles.reduce((n, c) => n + c.transactions.length, 0) === expectedTransactions,
  `wszystkie transakcje (${expectedTransactions} = zamknięcia + pozycje otwarte) są w cyklach, żadna nie zginęła ani nie jest zdublowana`,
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
  "dla każdego cyklu: zysk = wartość − zainwestowano + dywidendy + opłaty",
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
  "dla każdego cyklu: zysk = Σ wyniki transakcji + dywidendy + opłaty gotówkowe",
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
    `${account.product}: gotówka i wartość portfela zgodne z plikiem`,
  );
  check(
    eq(kpi.contributions, sum(ops(account.product, "deposit", "withdrawal"))),
    `${account.product}: wpłacono zgodnie z operacjami`,
  );
  check(
    eq(kpi.profit, new Decimal(kpi.value).minus(kpi.contributions)),
    `${account.product}: zysk = wartość − wpłaty`,
  );
  check(
    eq(kpi.unallocated.interest, sum(ops(account.product, "interest"))),
    `${account.product}: odsetki w części nieprzypisanej`,
  );
  check(
    eq(kpi.unallocated.other, 0),
    `${account.product}: wynik portfela = Σ cykli + odsetki (reszta ${kpi.unallocated.other})`,
  );
  check(
    eq(
      sum(cyclesOf(account.id).flatMap((c) => c.dividends.map((d) => d.amount))),
      sum(ops(account.product, "dividend")),
    ),
    `${account.product}: wszystkie dywidendy przypisane do cykli`,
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
  `wpłacono łącznie (${all.contributions}) = wpłaty zewnętrzne, przelewy wewnętrzne się znoszą`,
);
check(
  eq(all.profit, sum(Object.values(portfolio.kpis.byAccount).map((k) => k.profit))) &&
    eq(all.value, sum(Object.values(portfolio.kpis.byAccount).map((k) => k.value))),
  "suma kont = suma KPI poszczególnych kont",
);
check(
  main !== undefined && eq(portfolio.kpis.byAccount[main.id].value, 0),
  "konto główne jest przelotowe (wartość 0)",
);
check(
  all.asOf?.getTime() === Math.min(...parsed.map((p) => p.exportedAt.getTime())),
  "„stan na” = najstarsza data wyceny",
);
console.log(
  `  i  wpłacono ${all.contributions}, wartość ${all.value}, zysk ${all.profit} (${all.profitPercent}%), nieprzypisane ${all.unallocated.total}`,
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
  `każdy instrument ma wywnioskowaną walutę (${summary})`,
);
check(
  portfolio.cycles.filter((c) => c.ticker.endsWith(".US")).every((c) => c.currency === "USD") &&
    portfolio.cycles.filter((c) => c.ticker.endsWith(".PL")).every((c) => c.currency === "PLN"),
  ".US to zawsze USD, a .PL zawsze PLN",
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
  "ceny kupna transakcji pochodzą wprost z pliku",
);

console.log("\n7) Kolejność, filtry i paginacja na prawdziwych cyklach");
const ordered = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ size: "100" })).rows;
check(ordered.length === 42, "42 cykle w sumie");
check(
  ordered.every((c, i) => i === 0 || compareCycles(ordered[i - 1], c) <= 0),
  "lista jest posortowana zgodnie z regułą (otwarte, potem zamknięte od najnowszego zamknięcia)",
);
const firstClosed = ordered.findIndex((c) => c.status === "closed");
check(
  ordered.slice(0, firstClosed).every((c) => c.status === "open") &&
    ordered.slice(firstClosed).every((c) => c.status === "closed"),
  "wszystkie otwarte są przed zamkniętymi",
);
const closedDates = ordered.slice(firstClosed).map((c) => c.closedAt!.getTime());
check(
  closedDates.every((d, i) => i === 0 || closedDates[i - 1] >= d),
  "zamknięte: od najnowszej do najdawniej zamkniętej",
);
const p1 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({}));
const p2 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ page: "2" }));
const p3 = queryInvestments(portfolio.cycles, parseInvestmentsQuery({ page: "3" }));
check(
  p1.rows.length === 15 && p2.rows.length === 15 && p1.pageCount === 3,
  "domyślnie 15 na stronie: 15 + 15 + 12",
);
check(
  p3.rows.length === 12 &&
    new Set([...p1.rows, ...p2.rows, ...p3.rows].map((c) => c.id)).size === 42,
  "strony nie powtarzają wierszy",
);
check(
  queryInvestments(portfolio.cycles, parseInvestmentsQuery({ account: String(ike?.id) })).total ===
    10,
  "filtr konta IKE: 10",
);
check(
  queryInvestments(portfolio.cycles, parseInvestmentsQuery({ status: "open" })).total === 4,
  "filtr „otwarte”: 4",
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
  `wyszukiwanie „${sample.ticker.slice(0, 3).toLowerCase()}” zwraca tylko pasujące (${hits.rows.length})`,
);

console.log("\n8) Pozycje otwarte pochodzą tylko z najnowszego zrzutu");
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
  "nowszy zrzut zmienia wartość pozycji otwartych (+1000)",
);
check(
  cyclesOf(ike!.id)
    .flatMap((c) => c.transactions)
    .filter((t) => t.closedAt === null).length === parsedOf("IKE").openPositions.length,
  "pozycje otwarte nie są zdublowane przez starszy zrzut",
);
const olderId = await createPendingImport(
  await parseXtbFile(ikeFile.data, "older.xlsx"),
  sha(ikeFile.data),
);
await confirmPendingImport(olderId);
portfolio = buildPortfolio(await loadPortfolioInput());
check(
  eq(portfolio.kpis.byAccount[ike!.id].openValue, afterNewer.openValue),
  "wgranie starszego pliku nie cofa wyceny",
);
check(portfolio.cycles.length === 42, "liczba cykli bez zmian po dodatkowych zrzutach");

console.log(failures === 0 ? "\nWszystkie kontrole przeszły." : `\nNieudane kontrole: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
