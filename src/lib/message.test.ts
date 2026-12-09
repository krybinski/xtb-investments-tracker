import { describe, expect, it } from "vitest";
import { msg } from "./message";

describe("msg", () => {
  it("builds a message with a key and optional values", () => {
    expect(msg("k")).toEqual({ key: "k", values: undefined });
    expect(msg("k", { n: 2, s: "x" })).toEqual({ key: "k", values: { n: 2, s: "x" } });
  });
});
