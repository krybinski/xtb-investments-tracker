import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { XtbParseError } from "@/lib/xtb/errors";
import { parseXtbFile } from "@/lib/xtb/parse";
import { buildXtbWorkbook, fixtureSpec } from "./testing/workbook";

const d = (s: string) => new Date(`${s}Z`);

const parse = () =>
  parseXtbFile(readFileSync(new URL("./testing/anonymized.xlsx", import.meta.url)), "fixture.xlsx");

describe("parseXtbFile on the anonymized fixture", () => {
  it("reads the account and dates", async () => {
    const file = await parse();
    expect(file.accountNo).toBe("00000001");
    expect(file.product).toBe("IKE");
    expect(file.dateFrom).toEqual(d("2025-12-31T23:00:00"));
    expect(file.dateTo).toEqual(d("2026-12-09T09:00:00"));
    expect(file.exportedAt).toEqual(d("2026-12-09T09:00:05"));
  });

  it("reads all rows of the three sheets", async () => {
    const file = await parse();
    expect(file.cashOperations).toHaveLength(8);
    expect(file.closedPositions).toHaveLength(2);
    expect(file.openPositions).toHaveLength(1);
    expect(file.warnings).toEqual([]);
  });

  it("normalizes values to text with fixed precision", async () => {
    const file = await parse();
    expect(file.cashOperations[0]).toMatchObject({
      xtbId: "9001",
      kind: "deposit",
      amount: "2000.00",
      ticker: null,
    });
    expect(file.closedPositions[0]).toMatchObject({
      positionId: "1001",
      volume: "2",
      purchaseValue: "300.00",
      saleValue: "320.00",
      profitLoss: "20.00",
    });
  });

  it("takes the instrument name from the summary row and ignores the sheet's account number", async () => {
    const [position] = (await parse()).openPositions;
    expect(position).toMatchObject({
      positionId: "2001",
      ticker: "BBB.DE",
      instrumentName: "Beta ETF",
      value: "550.00",
      netProfit: "50.00",
    });
  });

  it("passes every integrity check against the totals in the file", async () => {
    const file = await parse();
    expect(file.checks.map((c) => c.id)).toEqual([
      "cash-total",
      "closed-total",
      "open-value",
      "open-profit",
    ]);
    expect(file.checks.every((c) => c.ok && c.expected !== null)).toBe(true);
    expect(file.totals).toEqual({ cashTotal: "1538.22", closedTotal: "30.00" });
    expect(file.openValue).toBe("550.00");
    expect(file.openProfit).toBe("50.00");
  });
});

describe("parseXtbFile edge cases", () => {
  it("flags a discrepancy against the total row", async () => {
    const buffer = await buildXtbWorkbook({ ...fixtureSpec(), cashTotal: 1000 });
    const file = await parseXtbFile(buffer, "x.xlsx");
    const check = file.checks.find((c) => c.id === "cash-total");
    expect(check).toMatchObject({ ok: false, expected: "1000.00", actual: "1538.22" });
  });

  it("skips the check when the file has no total row", async () => {
    const buffer = await buildXtbWorkbook({ ...fixtureSpec(), cashTotal: null });
    const file = await parseXtbFile(buffer, "x.xlsx");
    expect(file.checks.find((c) => c.id === "cash-total")).toMatchObject({
      expected: null,
      ok: true,
    });
  });

  it("skips a bad row with a warning instead of failing the file", async () => {
    const spec = fixtureSpec();
    spec.cash = [
      ...spec.cash!,
      { type: "IKE deposit", time: new Date(NaN), amount: 5, id: "9100" },
    ];
    const file = await parseXtbFile(await buildXtbWorkbook(spec), "x.xlsx");
    expect(file.cashOperations).toHaveLength(8);
    expect(file.warnings).toContainEqual(
      expect.objectContaining({ sheet: "Cash Operations", code: "rowSkipped" }),
    );
  });

  it("warns about unknown operation types and keeps them as `other`", async () => {
    const spec = fixtureSpec();
    spec.cash = [
      ...spec.cash!,
      { type: "Mystery", time: d("2026-06-01T10:00:00"), amount: 1, id: "9101" },
    ];
    const file = await parseXtbFile(await buildXtbWorkbook(spec), "x.xlsx");
    expect(file.cashOperations.at(-1)?.kind).toBe("other");
    expect(file.warnings).toContainEqual(
      expect.objectContaining({
        code: "unknownOperationType",
        values: { type: "Mystery", count: 1 },
      }),
    );
  });

  it("warns about short positions", async () => {
    const spec = fixtureSpec();
    spec.closed = spec.closed!.map((r) => ({ ...r, type: "SELL" }));
    const file = await parseXtbFile(await buildXtbWorkbook(spec), "x.xlsx");
    expect(file.warnings).toContainEqual(
      expect.objectContaining({
        sheet: "Closed Positions",
        code: "shortPositions",
        values: { count: 2 },
      }),
    );
  });

  it("falls back to the end of the range when the valuation time is missing", async () => {
    const file = await parseXtbFile(
      await buildXtbWorkbook({ ...fixtureSpec(), exportedAt: null }),
      "x.xlsx",
    );
    expect(file.exportedAt).toEqual(file.dateTo);
    expect(file.warnings).toContainEqual(expect.objectContaining({ code: "missingExportedAt" }));
  });

  it("rejects a file with several accounts in one file", async () => {
    const spec = fixtureSpec();
    spec.cash = [
      ...spec.cash!,
      { type: "Deposit", time: d("2026-06-01T10:00:00"), amount: 1, id: "9102", product: "IKZE" },
    ];
    await expect(parseXtbFile(await buildXtbWorkbook(spec), "x.xlsx")).rejects.toMatchObject({
      msg: { key: "multipleAccounts" },
    });
  });

  it("rejects a missing sheet", async () => {
    const buffer = await buildXtbWorkbook({ ...fixtureSpec(), omitSheets: ["Open Positions"] });
    await expect(parseXtbFile(buffer, "x.xlsx")).rejects.toBeInstanceOf(XtbParseError);
  });

  it("rejects something that is not an XLSX file", async () => {
    await expect(parseXtbFile(Buffer.from("not a spreadsheet"), "x.xlsx")).rejects.toMatchObject({
      msg: { key: "unreadableFile" },
    });
  });
});
