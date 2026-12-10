import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, isLocale, toLocale } from "./config";

describe("isLocale", () => {
  it("accepts only supported languages", () => {
    expect(isLocale("pl")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("toLocale", () => {
  it("keeps a supported language and falls back to the default", () => {
    expect(toLocale("en")).toBe("en");
    expect(toLocale("klingon")).toBe(DEFAULT_LOCALE);
    expect(toLocale(undefined)).toBe(DEFAULT_LOCALE);
  });
});
