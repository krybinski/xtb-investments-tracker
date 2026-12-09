import { describe, expect, it } from "vitest";
import { parseNumber, sum, toMoney, toQuantity } from "./numbers";

describe("numbers", () => {
  it("parseNumber accepts numbers and numeric text only", () => {
    expect(parseNumber(1.5)).toBe(1.5);
    expect(parseNumber(" 2.5 ")).toBe(2.5);
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("abc")).toBeNull();
    expect(parseNumber(Number.NaN)).toBeNull();
    expect(parseNumber(Infinity)).toBeNull();
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber(new Date())).toBeNull();
  });

  it("toMoney rounds to 2 places and removes float noise", () => {
    expect(toMoney(-36.80999999999999)).toBe("-36.81");
    expect(toMoney(5)).toBe("5.00");
    expect(toMoney(0.1 + 0.2)).toBe("0.30");
  });

  it("toQuantity keeps up to 6 places without trailing zeros", () => {
    expect(toQuantity(2.0862)).toBe("2.0862");
    expect(toQuantity(3)).toBe("3");
    expect(toQuantity(0.12345678)).toBe("0.123457");
  });

  it("sum adds decimal text exactly", () => {
    expect(sum(["0.1", "0.2"]).toFixed(2)).toBe("0.30");
    expect(sum([]).toFixed(2)).toBe("0.00");
  });
});

describe("parseNumber strictness", () => {
  it("rejects text that Number() would accept but is not a plain number", () => {
    expect(parseNumber("0x10")).toBeNull();
    expect(parseNumber("Infinity")).toBeNull();
    expect(parseNumber("1,5")).toBeNull(); // a decimal comma is not guessed
    expect(parseNumber("1 000")).toBeNull();
    expect(parseNumber("--1")).toBeNull();
  });
  it("accepts signs, leading and trailing dots and scientific notation", () => {
    expect(parseNumber("-1.5")).toBe(-1.5);
    expect(parseNumber("+2")).toBe(2);
    expect(parseNumber(".5")).toBe(0.5);
    expect(parseNumber("5.")).toBe(5);
    expect(parseNumber("1e3")).toBe(1000);
    expect(parseNumber("1.5E-2")).toBe(0.015);
  });
});

describe("rounding edge cases", () => {
  it("does not produce a negative zero", () => {
    expect(toMoney(-0.001)).toBe("0.00");
    expect(toQuantity(-1e-9)).toBe("0");
  });
});
