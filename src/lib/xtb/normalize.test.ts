import { describe, expect, it } from "vitest";
import { mapCashKind } from "@/lib/xtb/normalize";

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
