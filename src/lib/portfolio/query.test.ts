import { describe, expect, it } from "vitest";
import {
  compareBy,
  DEFAULT_PAGE_SIZE,
  normalizeSearch,
  parseInvestmentsQuery,
  queryInvestments,
  type InvestmentsQuery,
} from "./query";
import { cyclesOf, day, position } from "./testing";

describe("parseInvestmentsQuery", () => {
  it("uses defaults for an empty query", () => {
    expect(parseInvestmentsQuery({})).toEqual({
      accountId: null,
      status: "all",
      search: "",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
      sort: null,
      sortDir: "asc",
    });
  });

  it("reads valid values", () => {
    expect(
      parseInvestmentsQuery({
        account: "2",
        status: "open",
        q: " abc ",
        page: "3",
        size: "50",
        sort: "profit",
        dir: "desc",
      }),
    ).toEqual({
      accountId: 2,
      status: "open",
      search: "abc",
      page: 3,
      pageSize: 50,
      sort: "profit",
      sortDir: "desc",
    });
  });

  it("replaces invalid values with defaults", () => {
    expect(
      parseInvestmentsQuery({
        account: "-1",
        status: "x",
        page: "0",
        size: "7",
        sort: "nope",
        dir: "up",
      }),
    ).toMatchObject({
      accountId: null,
      status: "all",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
      sort: null,
      sortDir: "asc",
    });
    expect(parseInvestmentsQuery({ account: "1.5", page: "abc" })).toMatchObject({
      accountId: null,
      page: 1,
    });
  });

  it("caps the search length", () => {
    expect(parseInvestmentsQuery({ q: "a".repeat(500) }).search).toHaveLength(100);
  });
});

describe("normalizeSearch", () => {
  it("lowercases and strips Polish diacritics, including ł", () => {
    expect(normalizeSearch("Żółć Łódź")).toBe("zolc lodz");
  });
});

const base: InvestmentsQuery = parseInvestmentsQuery({});
const sample = () =>
  cyclesOf([
    position({
      positionId: "a",
      ticker: "AAA.PL",
      instrumentName: "Alpha",
      openedAt: day("2026-01-01"),
      closedAt: day("2026-02-01"),
      value: "150.00",
    }),
    position({
      positionId: "b",
      ticker: "BBB.PL",
      instrumentName: "Żółw",
      openedAt: day("2026-03-01"),
      closedAt: null,
      value: "90.00",
    }),
    position({
      positionId: "c",
      ticker: "CCC.US",
      instrumentName: "Gamma",
      accountId: 2,
      accountProduct: "IKZE",
      openedAt: day("2026-04-01"),
      closedAt: day("2026-05-01"),
    }),
  ]);

describe("queryInvestments", () => {
  it("shows open cycles first, then closed by newest close date", () => {
    const page = queryInvestments(sample(), base);
    expect(page.rows.map((c) => c.ticker)).toEqual(["BBB.PL", "CCC.US", "AAA.PL"]);
    expect(page.counts).toEqual({ all: 3, open: 1, closed: 2 });
  });

  it("filters by account and status; counts ignore the status filter", () => {
    const page = queryInvestments(sample(), { ...base, accountId: 1, status: "closed" });
    expect(page.rows.map((c) => c.ticker)).toEqual(["AAA.PL"]);
    expect(page.counts).toEqual({ all: 2, open: 1, closed: 1 });
  });

  it("searches ticker and name without diacritics", () => {
    expect(
      queryInvestments(sample(), { ...base, search: "zolw" }).rows.map((c) => c.ticker),
    ).toEqual(["BBB.PL"]);
    expect(queryInvestments(sample(), { ...base, search: "ccc" }).total).toBe(1);
    expect(queryInvestments(sample(), { ...base, search: "nothing" }).total).toBe(0);
  });

  it("sorts by a column in both directions", () => {
    const asc = queryInvestments(sample(), { ...base, sort: "profit", sortDir: "asc" });
    const desc = queryInvestments(sample(), { ...base, sort: "profit", sortDir: "desc" });
    expect(asc.rows.map((c) => c.ticker)).toEqual(["BBB.PL", "CCC.US", "AAA.PL"]);
    expect(desc.rows.map((c) => c.ticker)).toEqual(["AAA.PL", "CCC.US", "BBB.PL"]);
  });

  it("sorts by text and puts missing values last in either direction", () => {
    const [a, b] = cyclesOf([
      position({ positionId: "a", ticker: "AAA.PL", purchaseValue: "0.00", value: "5.00" }),
      position({ positionId: "b", ticker: "BBB.PL" }),
    ]);
    for (const dir of ["asc", "desc"] as const) {
      expect(
        [a, b]
          .toSorted(compareBy("profitPercent", dir))
          .map((c) => c.ticker)
          .at(-1),
      ).toBe("AAA.PL");
    }
    expect([b, a].toSorted(compareBy("instrument", "asc")).map((c) => c.ticker)).toEqual([
      "AAA.PL",
      "BBB.PL",
    ]);
  });

  it("paginates and corrects a page that is too large", () => {
    const many = cyclesOf(
      Array.from({ length: 20 }, (_, i) => position({ positionId: `p${i}`, ticker: `T${i}.PL` })),
    );
    const first = queryInvestments(many, base);
    expect(first).toMatchObject({ total: 20, page: 1, pageCount: 2 });
    expect(first.rows).toHaveLength(15);
    const last = queryInvestments(many, { ...base, page: 99 });
    expect(last).toMatchObject({ page: 2 });
    expect(last.rows).toHaveLength(5);
  });

  it("returns one empty page for no results", () => {
    expect(queryInvestments([], base)).toMatchObject({ rows: [], total: 0, page: 1, pageCount: 1 });
  });
});

describe("compareBy", () => {
  const [a, b] = cyclesOf([
    position({
      positionId: "a",
      ticker: "AAA.PL",
      closedAt: null,
      purchaseValue: "100.00",
      value: "120.00",
    }),
    position({ positionId: "b", ticker: "BBB.PL", purchaseValue: "300.00", value: "330.00" }),
  ]);
  const order = (key: Parameters<typeof compareBy>[0], dir: "asc" | "desc") =>
    [a, b].toSorted(compareBy(key, dir)).map((c) => c.ticker);

  it.each([
    ["invested", "asc", ["AAA.PL", "BBB.PL"]],
    ["invested", "desc", ["BBB.PL", "AAA.PL"]],
    ["value", "desc", ["BBB.PL", "AAA.PL"]],
    ["status", "asc", ["AAA.PL", "BBB.PL"]], // open first
    ["status", "desc", ["BBB.PL", "AAA.PL"]],
    ["profitPercent", "desc", ["AAA.PL", "BBB.PL"]], // 20% vs 10%
    ["count", "asc", ["AAA.PL", "BBB.PL"]], // a tie falls back to the default order
  ] as const)("%s %s", (key, dir, expected) => {
    expect(order(key, dir)).toEqual(expected);
  });
});
