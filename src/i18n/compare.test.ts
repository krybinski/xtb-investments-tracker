import { describe, expect, it } from "vitest";
import { compareMessages, flatten, placeholders } from "./compare";
import en from "./messages/en.json";
import pl from "./messages/pl.json";

describe("flatten", () => {
  it("joins nested keys with dots", () => {
    expect([...flatten({ a: { b: "x", c: { d: "y" } }, e: "z" })]).toEqual([
      ["a.b", "x"],
      ["a.c.d", "y"],
      ["e", "z"],
    ]);
  });
});

describe("placeholders", () => {
  it("finds arguments, ICU arguments and rich-text tags, ignoring order", () => {
    expect(placeholders("Hi {name}, {count, plural, one {# item} other {# items}} <b>x</b>")).toBe(
      "<b>,count,name",
    );
    expect(placeholders("plain text")).toBe("");
  });
});

describe("compareMessages", () => {
  it("is empty for matching trees", () => {
    expect(compareMessages({ a: "x {n}" }, { a: "y {n}" })).toEqual([]);
  });
  it("reports missing and extra keys and placeholder differences", () => {
    const problems = compareMessages({ a: "x {n}", b: "y" }, { a: "x", c: "z" });
    expect(problems).toHaveLength(3);
    expect(problems.join("\n")).toMatch(/missing "b"/);
    expect(problems.join("\n")).toMatch(/placeholders differ in "a"/);
    expect(problems.join("\n")).toMatch(/extra key "c"/);
  });
});

describe("the real language files", () => {
  it("have the same keys and placeholders", () => {
    expect(compareMessages(pl, en)).toEqual([]);
  });
  it("have no empty messages", () => {
    for (const [lang, tree] of [
      ["pl", pl],
      ["en", en],
    ] as const) {
      for (const [key, message] of flatten(tree)) {
        expect(message.trim(), `${lang}: ${key}`).not.toBe("");
      }
    }
  });
});
