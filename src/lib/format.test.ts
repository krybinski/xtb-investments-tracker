import { describe, expect, it } from "vitest";
import { getFormatters } from "@/lib/format";

// Intl uses non-breaking and narrow spaces; compare with ordinary ones.
const plain = (s: string) => s.replace(/[\s  ]/g, " ");

describe("formatters (pl)", () => {
  const f = getFormatters("pl");

  it("formats amounts in PLN with a thousands separator, even for four digits", () => {
    expect(plain(f.formatPln("1234.5"))).toBe("1 234,50 zł");
    expect(plain(f.formatPln("-0.5"))).toBe("-0,50 zł");
  });

  it("shows a sign for non-zero profit only", () => {
    expect(plain(f.formatSignedPln("12.3"))).toBe("+12,30 zł");
    expect(plain(f.formatSignedPln("-12.3"))).toBe("-12,30 zł");
    expect(plain(f.formatSignedPln(0))).toBe("0,00 zł");
  });

  it("formats percentages given in percent, not as fractions", () => {
    expect(plain(f.formatSignedPercent(23.19))).toBe("+23,19%");
    expect(plain(f.formatSignedPercent(-1))).toBe("-1,00%");
    expect(plain(f.formatShare(23.24))).toBe("23,2%");
  });

  it("formats quantity without padding, and price with the currency", () => {
    expect(plain(f.formatQuantity("2.0862"))).toBe("2,0862");
    expect(plain(f.formatQuantity("1234.123456789"))).toBe("1 234,123457");
    expect(plain(f.formatPrice("143.5", "EUR"))).toBe("143,50 EUR");
    expect(plain(f.formatPrice("143.5", null))).toBe("143,50");
  });

  it("shows dates in Warsaw time, not UTC", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Warsaw.
    expect(f.formatDate(new Date("2026-12-31T23:30:00Z"))).toBe("01.01.2027");
    expect(f.formatMonth(new Date("2026-12-31T23:30:00Z"))).toBe("01.2027");
    expect(plain(f.formatDateTime(new Date("2026-06-15T10:05:00Z")))).toBe("15.06.2026, 12:05");
  });
});

describe("chart axis formatters", () => {
  it("formats axis dates and compact amounts", () => {
    const f = getFormatters("en");
    const date = new Date("2026-03-15T12:00:00Z");
    expect(f.formatAxisDate(date, false)).toBe("15 Mar");
    expect(f.formatAxisDate(date, true)).toBe("Mar 26");
    expect(f.formatCompact(12_500)).toBe("12.5k");
    expect(f.formatCompact(900)).toBe("900");
  });
});

describe("formatters (en)", () => {
  it("follow the interface language", () => {
    const f = getFormatters("en");
    expect(f.formatPln("1234.5")).toContain("1,234.50");
    expect(f.formatSignedPercent(5)).toBe("+5.00%");
  });

  it("are cached per locale", () => {
    expect(getFormatters("en")).toBe(getFormatters("en"));
    expect(getFormatters("en")).not.toBe(getFormatters("pl"));
  });
});
