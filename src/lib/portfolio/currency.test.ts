import { describe, expect, it } from "vitest";
import { impliedRate, inferCurrency, inferInstrumentCurrency } from "./currency";

describe("inferCurrency", () => {
  it.each([
    ["AAA.PL", null, "PLN"],
    ["AAPL.US", null, "USD"],
    ["VWCE.DE", null, "EUR"],
    ["NOSUFFIX", null, null],
    ["X.UNKNOWN", null, null],
    ["X.UK", null, null],
    ["X.UK", 0.05, "GBX"],
    ["X.UK", 5, "GBP"],
    ["X.UK", 4, "USD"],
  ])("%s with rate %s → %s", (ticker, rate, currency) => {
    expect(inferCurrency(ticker, rate)).toBe(currency);
  });
});

describe("impliedRate", () => {
  it("is the PLN cost of one price unit", () => {
    expect(impliedRate({ purchaseValue: "400", volume: "2", openPrice: "50" })).toBe(4);
  });
  it("is null when it cannot be computed", () => {
    expect(impliedRate({ purchaseValue: "0", volume: "2", openPrice: "50" })).toBeNull();
    expect(impliedRate({ purchaseValue: "10", volume: "0", openPrice: "50" })).toBeNull();
  });
});

describe("inferInstrumentCurrency", () => {
  it("uses the first position with a computable rate (London needs it)", () => {
    const positions = [
      { purchaseValue: "0", volume: "1", openPrice: "1" },
      { purchaseValue: "50", volume: "10", openPrice: "1000" },
    ];
    expect(inferInstrumentCurrency("X.UK", positions)).toBe("GBX");
  });
  it("falls back to the suffix only", () => {
    expect(inferInstrumentCurrency("A.US", [])).toBe("USD");
    expect(inferInstrumentCurrency("A.UK", [])).toBeNull();
  });
});
