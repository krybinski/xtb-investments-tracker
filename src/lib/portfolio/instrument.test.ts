import { describe, expect, it } from "vitest";
import { instrumentKind, logoSource } from "./instrument";

describe("instrumentKind", () => {
  it.each([
    ["ETF", "etf"],
    ["etf ", "etf"],
    ["ETC", "etf"],
    ["Stock", "stock"],
    ["STK", "stock"],
    ["Shares", "stock"],
    ["CFD", "other"],
    ["", "other"],
  ])("%j → %s", (category, kind) => {
    expect(instrumentKind(category)).toBe(kind);
  });
});

describe("logoSource", () => {
  it("prefers a known domain, case-insensitively", () => {
    expect(logoSource("xtb.pl")).toEqual({ type: "domain", value: "xtb.com" });
    expect(logoSource("WEBQ.DE")).toEqual({ type: "domain", value: "amundi.com" });
  });
  it("looks up US stocks by bare symbol", () => {
    expect(logoSource("aapl.us")).toEqual({ type: "ticker", value: "AAPL" });
  });
  it("has no reliable source for other exchanges or odd tickers", () => {
    expect(logoSource("ZZZ.PL")).toBeNull();
    expect(logoSource("NODOT")).toBeNull();
    expect(logoSource(".US")).toBeNull();
  });
});
