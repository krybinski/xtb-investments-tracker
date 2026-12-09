import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("joins class names and skips falsy values", () => {
    expect(cn("a", false, undefined, "b")).toContain("a");
    expect(cn("a", false, undefined, "b")).toContain("b");
    expect(cn("a", false)).not.toContain("false");
  });
});
