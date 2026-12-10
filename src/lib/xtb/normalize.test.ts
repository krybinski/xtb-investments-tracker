import { describe, expect, it } from "vitest";
import { mapCashKind, normalizeCash, normalizeOpen } from "@/lib/xtb/normalize";

describe("mapCashKind", () => {
  it.each([
    ["IKE deposit", "deposit"],
    ["IKZE deposit", "deposit"],
    ["Deposit", "deposit"],
    ["Withdrawal", "withdrawal"],
    ["IKE withdrawal", "withdrawal"],
    ["Stock purchase", "stock_purchase"],
    ["Stock sell", "stock_sell"],
    ["Dividend", "dividend"],
    ["Free funds interest", "interest"],
    ["Free funds interest tax", "tax"],
    ["SEC fee", "fee"],
    ["Fees", "fee"],
    ["Something new", "other"],
    ["", "other"],
  ])("%s → %s", (raw, kind) => {
    expect(mapCashKind(raw)).toBe(kind);
  });

  it("treats a dividend tax as a tax, not a dividend", () => {
    expect(mapCashKind("Dividend tax")).toBe("tax");
    expect(mapCashKind("Withholding tax")).toBe("tax");
  });

  it("ignores case and surrounding whitespace", () => {
    expect(mapCashKind("  STOCK PURCHASE ")).toBe("stock_purchase");
    expect(mapCashKind("dividend")).toBe("dividend");
  });
});

const table = (records: Record<string, unknown>[]) => ({
  headerRow: 5,
  records: records.map((values, i) => ({ rowNumber: 6 + i, values })),
});

describe("normalizeOpen", () => {
  it("names positions after the preceding summary row and falls back to the ticker", () => {
    const { rows } = normalizeOpen(
      table([
        {
          type: "BUY",
          "instrument/position": "orphan",
          ticker: "ORP.US",
          volume: 1,
          value: 10,
          "net profit": 1,
          "open price": 9,
          "current price": 10,
          "open time (utc)": new Date("2026-01-01T00:00:00Z"),
          product: "IKE",
        },
        { type: "", "instrument/position": "Named ETF", product: "IKE" },
        {
          type: "BUY",
          "instrument/position": "p1",
          ticker: "NAM.DE",
          volume: 2,
          value: 20,
          "net profit": 2,
          "open price": 9,
          "current price": 10,
          "open time (utc)": new Date("2026-01-02T00:00:00Z"),
          product: "IKE",
        },
      ]),
    );
    expect(rows.map((r) => [r.positionId, r.instrumentName])).toEqual([
      ["orphan", "ORP.US"],
      ["p1", "Named ETF"],
    ]);
  });

  it("treats a missing sheet table as no open positions", () => {
    expect(normalizeOpen(null)).toEqual({ rows: [], warnings: [], products: [] });
  });

  it("skips a position row with a broken value and warns", () => {
    const { rows, warnings } = normalizeOpen(
      table([
        {
          type: "BUY",
          "instrument/position": "p1",
          ticker: "A.PL",
          volume: "n/a",
          value: 1,
          "net profit": 0,
          "open price": 1,
          "current price": 1,
          "open time (utc)": new Date(),
          product: "IKE",
        },
      ]),
    );
    expect(rows).toEqual([]);
    expect(warnings[0]).toMatchObject({ code: "rowSkipped", sheet: "Open Positions" });
  });
});

const cashRow = (extra: Record<string, unknown>) => ({
  type: "Dividend",
  time: new Date("2026-03-15T10:00:00Z"),
  amount: 10,
  id: "1",
  product: "IKE",
  ...extra,
});

describe("normalizeCash", () => {
  it("reads the Total row as the check value and does not treat it as an operation", () => {
    const { rows, total } = normalizeCash(table([cashRow({}), { type: "Total", amount: 10 }]));
    expect(rows).toHaveLength(1);
    expect(total).toBe("10.00");
  });

  it("skips rows without an id or a valid date and says why", () => {
    const { rows, warnings } = normalizeCash(
      table([cashRow({ id: "" }), cashRow({ time: "garbage", id: "2" })]),
    );
    expect(rows).toEqual([]);
    expect(warnings).toHaveLength(2);
    expect(warnings[0].values?.issues).toContain("missing:xtbId");
    expect(warnings[1].values?.issues).toContain("date:occurredAt");
  });

  it("accepts dates given as ISO text and numeric ids", () => {
    const { rows } = normalizeCash(
      table([cashRow({ time: "2026-03-15 10:00:00", id: 123456789012 })]),
    );
    expect(rows[0].occurredAt).toEqual(new Date("2026-03-15T10:00:00Z"));
    expect(rows[0].xtbId).toBe("123456789012");
  });
});

describe("mapCashKind: transfers between own accounts", () => {
  it.each(["IKE deposit", "IKZE deposit", "IKZE return full", "IKZE return partial"])(
    "treats %s as a deposit or transfer",
    (type) => expect(mapCashKind(type)).toBe("deposit"),
  );
});
