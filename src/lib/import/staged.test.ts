import { describe, expect, it } from "vitest";
import { parseStaged } from "./staged";

const staged = {
  cashOperations: [
    {
      xtbId: "1",
      rawType: "Dividend",
      kind: "dividend",
      occurredAt: "2026-03-15T10:00:00.000Z",
      amount: "10.00",
      ticker: "AAA.PL",
      instrumentName: null,
      category: null,
      positionId: null,
      comment: "",
    },
  ],
  closedPositions: [],
  openPositions: [],
};

describe("parseStaged", () => {
  it("restores dates from the ISO text stored in jsonb", () => {
    const parsed = parseStaged(structuredClone(staged));
    expect(parsed.cashOperations[0].occurredAt).toEqual(new Date("2026-03-15T10:00:00Z"));
  });

  it("round-trips through JSON", () => {
    const parsed = parseStaged(staged);
    expect(parseStaged(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
  });

  it("throws on corrupted content", () => {
    expect(() => parseStaged({})).toThrow();
    expect(() => parseStaged({ ...staged, cashOperations: [{ xtbId: 1 }] })).toThrow();
    expect(() =>
      parseStaged({ ...staged, cashOperations: [{ ...staged.cashOperations[0], kind: "nope" }] }),
    ).toThrow();
  });
});
