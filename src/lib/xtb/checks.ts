import { Decimal } from "decimal.js";
import { sum, toMoney } from "./numbers";
import type { IntegrityCheck } from "./types";

// Tolerance for pennies: the total rows in the file are computed by XTB with floats.
const TOLERANCE = new Decimal("0.01");

function check(id: IntegrityCheck["id"], expected: string | null, actual: string): IntegrityCheck {
  return {
    id,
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
    check("cash-total", input.cashTotal, toMoney(sum(input.cashAmounts))),
    check("closed-total", input.closedTotal, toMoney(sum(input.closedProfits))),
    check("open-value", input.openValue, toMoney(sum(input.openValues))),
    check("open-profit", input.openProfit, toMoney(sum(input.openNetProfits))),
  ];
}
