import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocale, LOCALE_STORAGE_KEY, readStoredLocale, storeLocale } from "./config";

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  });
  return data;
}

afterEach(() => vi.unstubAllGlobals());

describe("isLocale", () => {
  it("accepts only supported languages", () => {
    expect(isLocale("pl")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("stored locale", () => {
  it("reads and writes the saved language", () => {
    const data = stubStorage();
    expect(readStoredLocale()).toBeNull();
    storeLocale("en");
    expect(data.get(LOCALE_STORAGE_KEY)).toBe("en");
    expect(readStoredLocale()).toBe("en");
  });

  it("ignores an unknown saved value", () => {
    stubStorage({ [LOCALE_STORAGE_KEY]: "klingon" });
    expect(readStoredLocale()).toBeNull();
  });

  it("does not throw when storage is unavailable (private mode, server)", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("full");
      },
    });
    expect(readStoredLocale()).toBeNull();
    expect(() => storeLocale("pl")).not.toThrow();
    vi.unstubAllGlobals();
    expect(readStoredLocale()).toBeNull(); // no `localStorage` at all
  });
});
