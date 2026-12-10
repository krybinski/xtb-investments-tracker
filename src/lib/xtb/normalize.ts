import { z } from "zod";
import { cellText, toDate, type RawRecord, type RawTable } from "./parser";
import { parseNumber, toMoney, toQuantity } from "./numbers";
import { CashOperationKind } from "@/lib/domain";
import { parseTransfer } from "./transfers";
import {
  XtbSheet,
  type NewCashOperation,
  type NewClosedPosition,
  type NewOpenPosition,
  type ParseWarning,
} from "./types";

export type ClosedPositionDraft = Omit<NewClosedPosition, "dedupKey">;

type Normalized<T> = {
  rows: T[];
  warnings: ParseWarning[];
  /** Values of the Product column from the data rows (to recognize the account). */
  products: string[];
};

/**
 * Maps the raw cash operation type to `kind`.
 * Order matters: "Dividend tax" must be a tax, not a dividend.
 */
export function mapCashKind(rawType: string): CashOperationKind {
  const type = rawType.trim().toLowerCase();
  if (/\btax\b/.test(type)) return CashOperationKind.Tax;
  if (type === "stock purchase") return CashOperationKind.StockPurchase;
  if (type === "stock sell") return CashOperationKind.StockSell;
  if (type === "dividend") return CashOperationKind.Dividend;
  if (/\binterest\b/.test(type)) return CashOperationKind.Interest;
  if (/\bfees?\b/.test(type)) return CashOperationKind.Fee;
  if (/withdraw/.test(type)) return CashOperationKind.Withdrawal;
  // Deposit, IKE deposit, IKZE deposit, and money coming back from IKE/IKZE ("IKZE return full").
  if (/\bdeposit$/.test(type) || parseTransfer(type)) return CashOperationKind.Deposit;
  return CashOperationKind.Other;
}

const text = (value: unknown) => cellText(value);
const textOrNull = (value: unknown) => cellText(value) || null;

/** Zod issue messages are codes `<problem>:<field>` (e.g. `number:amount`), translated by the client. */
function describeIssues(error: z.ZodError): string {
  return error.issues.map((i) => i.message).join(";");
}

const finiteNumber = (field: string) => z.number({ error: `number:${field}` }).finite();
const requiredText = (field: string) => z.string().min(1, `missing:${field}`);
const validDate = (field: string) => z.date({ error: `date:${field}` });

function rowWarning(
  sheet: ParseWarning["sheet"],
  record: RawRecord,
  error: z.ZodError,
): ParseWarning {
  return {
    sheet,
    row: record.rowNumber,
    code: "rowSkipped",
    values: { issues: describeIssues(error) },
  };
}

// ---- Cash Operations ---------------------------------------------------------------------

const cashSchema = z.object({
  rawType: requiredText("rawType"),
  occurredAt: validDate("occurredAt"),
  amount: finiteNumber("amount"),
  xtbId: requiredText("xtbId"),
});

export function normalizeCash(
  table: RawTable,
): Normalized<NewCashOperation> & { total: string | null } {
  const rows: NewCashOperation[] = [];
  const warnings: ParseWarning[] = [];
  const products: string[] = [];
  const unknownTypes = new Map<string, number>();
  let total: string | null = null;

  for (const record of table.records) {
    const v = record.values;
    const rawType = text(v.type);

    // The total row at the end of the sheet: not an operation, but used to check correctness.
    if (rawType.toLowerCase() === "total") {
      const amount = parseNumber(v.amount);
      if (amount !== null) total = toMoney(amount);
      continue;
    }

    const parsed = cashSchema.safeParse({
      rawType,
      occurredAt: toDate(v.time),
      amount: parseNumber(v.amount),
      xtbId: text(v.id),
    });
    if (!parsed.success) {
      warnings.push(rowWarning(XtbSheet.Cash, record, parsed.error));
      continue;
    }

    const kind = mapCashKind(parsed.data.rawType);
    if (kind === CashOperationKind.Other) {
      unknownTypes.set(rawType, (unknownTypes.get(rawType) ?? 0) + 1);
    }
    const product = text(v.product);
    if (product) products.push(product);

    rows.push({
      xtbId: parsed.data.xtbId,
      rawType: parsed.data.rawType,
      kind,
      occurredAt: parsed.data.occurredAt,
      amount: toMoney(parsed.data.amount),
      ticker: textOrNull(v.ticker),
      instrumentName: textOrNull(v.instrument),
      category: textOrNull(v.category),
      positionId: textOrNull(v["position id"]),
      comment: text(v.comment),
    });
  }

  for (const [type, count] of unknownTypes) {
    warnings.push({
      sheet: XtbSheet.Cash,
      code: "unknownOperationType",
      values: { type, count },
    });
  }

  return { rows, warnings, products, total };
}

// ---- Closed Positions --------------------------------------------------------------------

const closedSchema = z.object({
  positionId: requiredText("positionId"),
  ticker: requiredText("ticker"),
  volume: finiteNumber("volume"),
  openPrice: finiteNumber("openPrice"),
  closePrice: finiteNumber("closePrice"),
  openedAt: validDate("openedAt"),
  closedAt: validDate("closedAt"),
  purchaseValue: finiteNumber("purchaseValue"),
  saleValue: finiteNumber("saleValue"),
  grossProfit: finiteNumber("grossProfit"),
  profitLoss: finiteNumber("profitLoss"),
});

export function normalizeClosed(
  table: RawTable,
): Normalized<ClosedPositionDraft> & { total: string | null } {
  const rows: ClosedPositionDraft[] = [];
  const warnings: ParseWarning[] = [];
  const products: string[] = [];
  let total: string | null = null;
  let shortPositions = 0;

  for (const record of table.records) {
    const v = record.values;

    // The total row at the end of the sheet ("Profit/loss"): only for the correctness check.
    if (text(v.instrument).toLowerCase() === "profit/loss") {
      const amount = parseNumber(v["profit/loss"]);
      if (amount !== null) total = toMoney(amount);
      continue;
    }

    const parsed = closedSchema.safeParse({
      positionId: text(v["position id"]),
      ticker: text(v.ticker),
      volume: parseNumber(v.volume),
      openPrice: parseNumber(v["open price"]),
      closePrice: parseNumber(v["close price"]),
      openedAt: toDate(v["open time (utc)"]),
      closedAt: toDate(v["close time (utc)"]),
      purchaseValue: parseNumber(v["purchase value"]),
      saleValue: parseNumber(v["sale value"]),
      grossProfit: parseNumber(v["gross profit"]),
      profitLoss: parseNumber(v["profit/loss"]),
    });
    if (!parsed.success) {
      warnings.push(rowWarning(XtbSheet.Closed, record, parsed.error));
      continue;
    }
    const d = parsed.data;

    if (text(v.type).toUpperCase() !== "BUY") shortPositions++;
    const product = text(v.product);
    if (product) products.push(product);

    rows.push({
      positionId: d.positionId,
      ticker: d.ticker,
      instrumentName: text(v.instrument) || d.ticker,
      category: text(v.category),
      volume: toQuantity(d.volume),
      openPrice: toQuantity(d.openPrice),
      closePrice: toQuantity(d.closePrice),
      openedAt: d.openedAt,
      closedAt: d.closedAt,
      purchaseValue: toMoney(d.purchaseValue),
      saleValue: toMoney(d.saleValue),
      grossProfit: toMoney(d.grossProfit),
      profitLoss: toMoney(d.profitLoss),
      commission: toMoney(parseNumber(v.commission) ?? 0),
      comment: textOrNull(v.comment),
    });
  }

  if (shortPositions > 0) {
    warnings.push({
      sheet: XtbSheet.Closed,
      code: "shortPositions",
      values: { count: shortPositions },
    });
  }

  return { rows, warnings, products, total };
}

// ---- Open Positions ----------------------------------------------------------------------

const openSchema = z.object({
  positionId: requiredText("positionId"),
  ticker: requiredText("ticker"),
  volume: finiteNumber("volume"),
  value: finiteNumber("value"),
  netProfit: finiteNumber("netProfit"),
  openPrice: finiteNumber("openPrice"),
  currentPrice: finiteNumber("currentPrice"),
  openedAt: validDate("openedAt"),
});

/**
 * The sheet has two kinds of rows: a summary row for the instrument (empty Type column) and position rows
 * (Type = BUY, the "Instrument/Position" column holds the Position ID). We take only the position rows,
 * and take the instrument name from the preceding summary row.
 */
export function normalizeOpen(table: RawTable | null): Normalized<NewOpenPosition> {
  const rows: NewOpenPosition[] = [];
  const warnings: ParseWarning[] = [];
  const products: string[] = [];
  let currentName = "";
  let shortPositions = 0;

  for (const record of table?.records ?? []) {
    const v = record.values;
    const product = text(v.product);
    if (product) products.push(product);

    const type = text(v.type).toUpperCase();
    if (type === "") {
      currentName = text(v["instrument/position"]);
      continue;
    }

    const parsed = openSchema.safeParse({
      positionId: text(v["instrument/position"]),
      ticker: text(v.ticker),
      volume: parseNumber(v.volume),
      value: parseNumber(v.value),
      netProfit: parseNumber(v["net profit"]),
      openPrice: parseNumber(v["open price"]),
      currentPrice: parseNumber(v["current price"]),
      openedAt: toDate(v["open time (utc)"]),
    });
    if (!parsed.success) {
      warnings.push(rowWarning(XtbSheet.Open, record, parsed.error));
      continue;
    }
    const d = parsed.data;
    if (type !== "BUY") shortPositions++;

    rows.push({
      positionId: d.positionId,
      ticker: d.ticker,
      instrumentName: currentName || d.ticker,
      category: text(v.category),
      volume: toQuantity(d.volume),
      value: toMoney(d.value),
      netProfit: toMoney(d.netProfit),
      openPrice: toQuantity(d.openPrice),
      currentPrice: toQuantity(d.currentPrice),
      openedAt: d.openedAt,
    });
  }

  if (shortPositions > 0) {
    warnings.push({
      sheet: XtbSheet.Open,
      code: "shortPositions",
      values: { count: shortPositions },
    });
  }

  return { rows, warnings, products };
}
