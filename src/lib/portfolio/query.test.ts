import { describe, expect, it } from "vitest";
import {
  compareBy,
  DEFAULT_PAGE_SIZE,
  DEFAULT_QUERY,
  normalizeSearch,
  queryInvestments,
  SortDirection,
  SortKey,
  StatusFilter,
} from "./query";
import { loadInvestmentsParams, serializeInvestmentsParams } from "./search-params";
import { cyclesOf, day, position } from "./testing";

describe("investments URL parameters", () => {
  it("uses defaults for an empty query", () => {
    expect(loadInvestmentsParams({})).toEqual(DEFAULT_QUERY);
    expect(serializeInvestmentsParams(DEFAULT_QUERY)).toBe("");
  });

  it("reads valid values and writes them back", () => {
    const params = {
      status: "open",
      q: "abc",
      page: "3",
      size: "50",
      sort: "profit",
      dir: "desc",
    };
    const query = loadInvestmentsParams(params);
    expect(query).toEqual({
      status: StatusFilter.Open,
      q: "abc",
      page: 3,
      size: 50,
      sort: SortKey.Profit,
      dir: SortDirection.Desc,
    });
    expect(Object.fromEntries(new URLSearchParams(serializeInvestmentsParams(query)))).toEqual(
      params,
    );
  });

  it("replaces invalid values with defaults", () => {
    expect(
      loadInvestmentsParams({ status: "x", page: "0", size: "7", sort: "nope", dir: "up" }),
    ).toMatchObject({
      status: StatusFilter.All,
      page: 1,
      size: DEFAULT_PAGE_SIZE,
      sort: null,
      dir: SortDirection.Asc,
    });
    expect(loadInvestmentsParams({ page: "1.5" }).page).toBe(1);
    expect(loadInvestmentsParams({ page: "abc" }).page).toBe(1);
  });
});

describe("normalizeSearch", () => {
  it("lowercases and strips Polish diacritics, including ł", () => {
    expect(normalizeSearch("Żółć Łódź")).toBe("zolc lodz");
  });
});

const base = DEFAULT_QUERY;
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

  it("filters by status; counts ignore the status filter", () => {
    const page = queryInvestments(sample(), { ...base, status: StatusFilter.Closed });
    expect(page.rows.map((c) => c.ticker)).toEqual(["CCC.US", "AAA.PL"]);
    expect(page.counts).toEqual({ all: 3, open: 1, closed: 2 });
  });

  it("searches ticker and name without diacritics", () => {
    expect(queryInvestments(sample(), { ...base, q: "zolw" }).rows.map((c) => c.ticker)).toEqual([
      "BBB.PL",
    ]);
    expect(queryInvestments(sample(), { ...base, q: "  ccc  " }).total).toBe(1);
    expect(queryInvestments(sample(), { ...base, q: "nothing" }).total).toBe(0);
  });

  it("sorts by a column in both directions", () => {
    const asc = queryInvestments(sample(), {
      ...base,
      sort: SortKey.Profit,
      dir: SortDirection.Asc,
    });
    const desc = queryInvestments(sample(), {
      ...base,
      sort: SortKey.Profit,
      dir: SortDirection.Desc,
    });
    expect(asc.rows.map((c) => c.ticker)).toEqual(["BBB.PL", "CCC.US", "AAA.PL"]);
    expect(desc.rows.map((c) => c.ticker)).toEqual(["AAA.PL", "CCC.US", "BBB.PL"]);
  });

  it("sorts by text and puts missing values last in either direction", () => {
    const [a, b] = cyclesOf([
      position({ positionId: "a", ticker: "AAA.PL", purchaseValue: "0.00", value: "5.00" }),
      position({ positionId: "b", ticker: "BBB.PL" }),
    ]);
    for (const dir of Object.values(SortDirection)) {
      expect(
        [a, b]
          .toSorted(compareBy(SortKey.ProfitPercent, dir))
          .map((c) => c.ticker)
          .at(-1),
      ).toBe("AAA.PL");
    }
    expect(
      [b, a].toSorted(compareBy(SortKey.Instrument, SortDirection.Asc)).map((c) => c.ticker),
    ).toEqual(["AAA.PL", "BBB.PL"]);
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
  const order = (key: SortKey, dir: SortDirection) =>
    [a, b].toSorted(compareBy(key, dir)).map((c) => c.ticker);

  it.each([
    [SortKey.Invested, SortDirection.Asc, ["AAA.PL", "BBB.PL"]],
    [SortKey.Invested, SortDirection.Desc, ["BBB.PL", "AAA.PL"]],
    [SortKey.Value, SortDirection.Desc, ["BBB.PL", "AAA.PL"]],
    [SortKey.Status, SortDirection.Asc, ["AAA.PL", "BBB.PL"]], // open first
    [SortKey.Status, SortDirection.Desc, ["BBB.PL", "AAA.PL"]],
    [SortKey.ProfitPercent, SortDirection.Desc, ["AAA.PL", "BBB.PL"]], // 20% vs 10%
    [SortKey.Count, SortDirection.Asc, ["AAA.PL", "BBB.PL"]], // a tie falls back to the default order
  ] as const)("%s %s", (key, dir, expected) => {
    expect(order(key, dir)).toEqual(expected);
  });
});
