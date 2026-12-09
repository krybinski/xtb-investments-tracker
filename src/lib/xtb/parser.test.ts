import { describe, expect, it } from "vitest";
import { cellText, cellValue, toDate } from "./parser";

describe("cellValue", () => {
  it("passes through plain values and dates", () => {
    const date = new Date();
    expect(cellValue(5)).toBe(5);
    expect(cellValue("x")).toBe("x");
    expect(cellValue(date)).toBe(date);
  });
  it("returns null for empty cells and errors", () => {
    expect(cellValue(null)).toBeNull();
    expect(cellValue(undefined)).toBeNull();
    expect(cellValue({ error: "#N/A" } as never)).toBeNull();
  });
  it("unwraps formulas, rich text and hyperlinks", () => {
    expect(cellValue({ formula: "A1", result: 7 } as never)).toBe(7);
    expect(cellValue({ richText: [{ text: "a" }, { text: "b" }] } as never)).toBe("ab");
    expect(cellValue({ text: "link", hyperlink: "http://x" } as never)).toBe("link");
  });
});

describe("cellText", () => {
  it("trims text, stringifies numbers, and gives empty text for the rest", () => {
    expect(cellText("  a ")).toBe("a");
    expect(cellText(12)).toBe("12");
    expect(cellText(null)).toBe("");
    expect(cellText(new Date())).toBe("");
  });
});

describe("toDate", () => {
  it("passes a valid Date through and rejects an invalid one", () => {
    const date = new Date("2026-01-01T00:00:00Z");
    expect(toDate(date)).toBe(date);
    expect(toDate(new Date(NaN))).toBeNull();
  });
  it("treats text without a zone as UTC", () => {
    expect(toDate("2026-01-01 10:00:00")).toEqual(new Date("2026-01-01T10:00:00Z"));
    expect(toDate("2026-01-01T10:00:00")).toEqual(new Date("2026-01-01T10:00:00Z"));
  });
  it("respects an explicit zone", () => {
    expect(toDate("2026-01-01T10:00:00+01:00")).toEqual(new Date("2026-01-01T09:00:00Z"));
    expect(toDate("2026-01-01T10:00:00Z")).toEqual(new Date("2026-01-01T10:00:00Z"));
  });
  it("returns null for empty, non-date and non-text values", () => {
    expect(toDate("")).toBeNull();
    expect(toDate("not a date")).toBeNull();
    expect(toDate(5)).toBeNull();
    expect(toDate(null)).toBeNull();
  });
});
