import { describe, expect, it } from "vitest";
import {
  availablePresets,
  buildHistory,
  dateToDay,
  dayToDate,
  monthlySamples,
  rangeStart,
  sliceBetween,
  sliceRange,
  RangePreset,
} from "./history";
import { addDays, dayOf } from "@/lib/dates";
import { day, position } from "./testing";
import type { AccountInput, CashDailyInput, PortfolioInput } from "./types";

const account = (id: number, exportedAt: string, openValue = "0.00"): AccountInput => ({
  id,
  product: "IKE",
  accountNo: `a${id}`,
  exportedAt: day(exportedAt),
  openValue,
});

const cashDay = (
  accountId: number,
  date: string,
  cash: number,
  contributions = 0,
  taxes = 0,
): CashDailyInput => ({
  accountId,
  day: date,
  cash: String(cash),
  contributions: String(contributions),
  taxes: String(taxes),
});

const input = (overrides: Partial<PortfolioInput>): PortfolioInput => ({
  accounts: [],
  sums: [],
  cashDaily: [],
  events: [],
  flows: [],
  transfers: [],
  positions: [],
  ...overrides,
});

describe("day helpers", () => {
  it("dayOf uses Warsaw time", () => {
    expect(dayOf(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(dayOf(new Date("2026-06-15T10:00:00Z"))).toBe("2026-06-15");
  });
  it("addDays crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("calendar day conversion", () => {
  it("round-trips a day through a local Date, also around DST changes", () => {
    for (const value of ["2026-01-01", "2026-03-29", "2026-10-25", "2026-12-31"]) {
      expect(dateToDay(dayToDate(value))).toBe(value);
    }
    expect(dayToDate("2026-03-05").getDate()).toBe(5);
  });
});

describe("buildHistory (one account)", () => {
  // Deposit 1000 on 1 Jan, buy 400 on 3 Jan, sell for 460 on 5 Jan (a 60 gain), valuation on 6 Jan.
  const history = buildHistory(
    input({
      accounts: [account(1, "2026-01-06")],
      cashDaily: [
        cashDay(1, "2026-01-01", 1000, 1000),
        cashDay(1, "2026-01-03", -400),
        cashDay(1, "2026-01-05", 460),
      ],
      positions: [
        position({
          openedAt: day("2026-01-03"),
          closedAt: day("2026-01-05"),
          purchaseValue: "400.00",
          value: "460.00",
        }),
      ],
    }),
  );

  it("has one point for every day from the first operation to the valuation", () => {
    expect(history.map((p) => p.date)).toEqual([
      "2026-01-01",
      "2026-01-02",
      "2026-01-03",
      "2026-01-04",
      "2026-01-05",
      "2026-01-06",
    ]);
  });

  it("keeps the value flat while money moves between cash and a position at cost", () => {
    expect(history.slice(0, 4).map((p) => p.value)).toEqual([1000, 1000, 1000, 1000]);
    expect(history.map((p) => p.deposits)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
  });

  it("realizes the gain on the day of the sale", () => {
    expect(history[4]).toMatchObject({ value: 1060, profit: 60 });
  });

  it("uses the real value of open positions on the valuation day", () => {
    const withOpen = buildHistory(
      input({
        accounts: [account(1, "2026-01-03", "450.00")],
        cashDaily: [cashDay(1, "2026-01-01", 1000, 1000), cashDay(1, "2026-01-02", -400)],
        positions: [
          position({
            openedAt: day("2026-01-02"),
            closedAt: null,
            purchaseValue: "400.00",
            value: "450.00",
          }),
        ],
      }),
    );
    expect(withOpen.map((p) => p.value)).toEqual([1000, 1000, 1050]);
    expect(withOpen.at(-1)?.profit).toBe(50);
  });

  it("adds taxes back to the result but not to the value", () => {
    const [, second] = buildHistory(
      input({
        accounts: [account(1, "2026-01-02")],
        cashDaily: [cashDay(1, "2026-01-01", 100, 100), cashDay(1, "2026-01-02", -5, 0, -5)],
      }),
    );
    expect(second).toMatchObject({ value: 95, deposits: 100, profit: 0 });
  });

  it("is empty for an account without any history", () => {
    expect(buildHistory(input({ accounts: [account(1, "2026-01-06")] }))).toEqual([]);
    expect(buildHistory(input({}))).toEqual([]);
  });
});

describe("buildHistory (several accounts)", () => {
  const history = buildHistory(
    input({
      accounts: [account(1, "2026-01-03"), account(2, "2026-01-05")],
      cashDaily: [cashDay(1, "2026-01-01", 100, 100), cashDay(2, "2026-01-03", 50, 50)],
    }),
  );

  it("sums accounts per day, with nothing before an account starts", () => {
    expect(history.map((p) => [p.date, p.value])).toEqual([
      ["2026-01-01", 100],
      ["2026-01-02", 100],
      ["2026-01-03", 150],
      ["2026-01-04", 150],
      ["2026-01-05", 150],
    ]);
  });

  it("keeps the last state of an account that ended earlier", () => {
    expect(history.at(-1)).toMatchObject({ deposits: 150, profit: 0 });
  });
});

describe("monthlySamples", () => {
  it("keeps the last point of each month and the last overall", () => {
    const points = ["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-02"].map((date) => ({
      date,
      value: 0,
      deposits: 0,
      profit: 0,
    }));
    expect(monthlySamples(points).map((p) => p.date)).toEqual(["2026-01-31", "2026-02-02"]);
    expect(monthlySamples([])).toEqual([]);
  });
});

const points = (from: string, days: number) =>
  Array.from({ length: days }, (_, i) => ({
    date: addDays(from, i),
    value: i,
    deposits: 0,
    profit: 0,
  }));

describe("range presets", () => {
  it("counts presets back from the last day", () => {
    expect(rangeStart(RangePreset.OneMonth, "2026-12-09")).toBe("2026-11-09");
    expect(rangeStart(RangePreset.YearToDate, "2026-12-09")).toBe("2026-01-01");
    expect(rangeStart(RangePreset.All, "2026-12-09")).toBeNull();
    expect(rangeStart(RangePreset.Month, "2026-12-09")).toBe("2026-12-01");
  });

  it("starts the week on Monday", () => {
    expect(rangeStart(RangePreset.Week, "2026-12-09")).toBe("2026-12-07"); // Wednesday
    expect(rangeStart(RangePreset.Week, "2026-12-07")).toBe("2026-12-07"); // Monday
    expect(rangeStart(RangePreset.Week, "2026-12-06")).toBe("2026-11-30"); // Sunday
  });

  it("slices the history and keeps everything for `all`", () => {
    const all = points("2026-01-01", 340);
    expect(sliceRange(all, RangePreset.OneMonth)).toHaveLength(31);
    expect(sliceRange(all, RangePreset.All)).toHaveLength(340);
    expect(sliceRange(all, RangePreset.OneMonth).at(-1)).toEqual(all.at(-1));
    expect(sliceRange([], RangePreset.OneMonth)).toEqual([]);
  });

  it("offers only presets that narrow the history, without duplicates", () => {
    // 2026-01-01 … 2026-12-06 (a Sunday): the year and the 1-year window cover everything.
    expect(availablePresets(points("2026-01-01", 340))).toEqual([
      "week",
      "month",
      "1m",
      "3m",
      "all",
    ]);
    expect(availablePresets(points("2025-01-01", 700))).toContain("ytd");
    expect(availablePresets(points("2025-01-01", 700))).toContain("1y");
    // Ends on a Monday (2026-12-07): this week is a single day, too short for a chart.
    expect(availablePresets(points("2026-11-01", 37))).not.toContain("week");
    expect(availablePresets(points("2026-12-01", 2))).toEqual(["all"]);
  });

  it("slices between two days inclusively, with either side open", () => {
    const all = points("2026-01-01", 10);
    expect(sliceBetween(all, "2026-01-03", "2026-01-05").map((p) => p.date)).toEqual([
      "2026-01-03",
      "2026-01-04",
      "2026-01-05",
    ]);
    expect(sliceBetween(all, "2026-01-09", null)).toHaveLength(2);
    expect(sliceBetween(all, null, "2026-01-02")).toHaveLength(2);
    expect(sliceBetween(all, null, null)).toHaveLength(10);
    expect(sliceBetween(all, "2026-01-05", "2026-01-03")).toEqual([]);
  });
});

describe("buildHistory edge cases", () => {
  it("starts at an earlier position when the cash history begins later (incomplete import)", () => {
    const [first] = buildHistory(
      input({
        accounts: [account(1, "2026-01-10")],
        cashDaily: [cashDay(1, "2026-01-05", 100, 100)],
        positions: [
          position({
            openedAt: day("2026-01-02"),
            closedAt: null,
            purchaseValue: "40.00",
            value: "40.00",
          }),
        ],
      }),
    );
    expect(first.date).toBe("2026-01-02");
    // The position is counted without the cash that paid for it: the known limitation of a partial history.
    expect(first.value).toBe(40);
  });

  it("is empty when the valuation is older than the first operation", () => {
    expect(
      buildHistory(
        input({
          accounts: [account(1, "2026-01-01")],
          cashDaily: [cashDay(1, "2026-02-01", 5, 5)],
        }),
      ),
    ).toEqual([]);
  });

  it("does not let operations after the valuation day change the series", () => {
    const [only] = buildHistory(
      input({
        accounts: [account(1, "2026-01-01")],
        cashDaily: [cashDay(1, "2026-01-01", 100, 100), cashDay(1, "2026-03-01", 900, 900)],
      }),
    );
    expect(only).toMatchObject({ value: 100, deposits: 100 });
  });

  it("handles a withdrawal that empties the account", () => {
    const history = buildHistory(
      input({
        accounts: [account(1, "2026-01-03")],
        cashDaily: [cashDay(1, "2026-01-01", 100, 100), cashDay(1, "2026-01-03", -100, -100)],
      }),
    );
    expect(history.at(-1)).toMatchObject({ value: 0, deposits: 0, profit: 0 });
  });

  it("ignores operations of accounts that are not in the input", () => {
    expect(buildHistory(input({ cashDaily: [cashDay(9, "2026-01-01", 5, 5)] }))).toEqual([]);
  });
});
