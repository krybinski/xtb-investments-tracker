import { Decimal } from "decimal.js";
import { sum } from "./numbers";
import type { IntegrityCheck } from "./types";

// Tolerance for pennies: the total rows in the file are computed by XTB with floats.
const TOLERANCE = new Decimal("0.01");

function check(
  id: IntegrityCheck["id"],
  label: string,
  expected: string | null,
  actual: string,
): IntegrityCheck {
  return {
    id,
    label,
    expected,
    actual,
    // A missing value in the file means the check is skipped, not an error.
    ok: expected === null || new Decimal(actual).minus(expected).abs().lte(TOLERANCE),
  };
}

type CheckInput = {
  cashAmounts: readonly string[];
  cashTotal: string | null;
  closedProfits: readonly string[];
  closedTotal: string | null;
  openValues: readonly string[];
  openValue: string | null;
  openNetProfits: readonly string[];
  openProfit: string | null;
};

/**
 * Compares sums computed from the rows with the values XTB gives in the file.
 * A discrepancy means a skipped or misread row.
 */
export function buildIntegrityChecks(input: CheckInput): IntegrityCheck[] {
  return [
    check(
      "cash-total",
      "Suma operacji gotówkowych = wiersz „Total”",
      input.cashTotal,
      sum(input.cashAmounts).toFixed(2),
    ),
    check(
      "closed-total",
      "Suma wyników pozycji zamkniętych = wiersz „Profit/loss”",
      input.closedTotal,
      sum(input.closedProfits).toFixed(2),
    ),
    check(
      "open-value",
      "Suma wartości pozycji otwartych = „Open position value”",
      input.openValue,
      sum(input.openValues).toFixed(2),
    ),
    check(
      "open-profit",
      "Suma wyników pozycji otwartych = „Open position profit”",
      input.openProfit,
      sum(input.openNetProfits).toFixed(2),
    ),
  ];
}
