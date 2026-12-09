import { describe, expect, it } from "vitest";
import { parseStoredSettings } from "./table-settings";

describe("parseStoredSettings", () => {
  it("reads valid saved settings", () => {
    const text = JSON.stringify({ status: "open", size: 50, sort: "profit", dir: "desc" });
    expect(parseStoredSettings(text)).toEqual({
      status: "open",
      size: 50,
      sort: "profit",
      dir: "desc",
    });
  });

  it("returns null when nothing usable is stored", () => {
    expect(parseStoredSettings(null)).toBeNull();
    expect(parseStoredSettings("null")).toBeNull();
    expect(parseStoredSettings("42")).toBeNull();
    expect(parseStoredSettings("not json {")).toBeNull();
  });

  it("replaces unknown values with defaults instead of failing", () => {
    expect(
      parseStoredSettings(JSON.stringify({ status: "x", size: 7, sort: "nope", dir: "up" })),
    ).toEqual({
      status: "all",
      size: 15,
      sort: null,
      dir: "asc",
    });
    expect(parseStoredSettings("{}")).toMatchObject({ status: "all", size: 15 });
  });
});
