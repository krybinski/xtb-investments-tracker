import { describe, expect, it } from "vitest";
import { buildStructure, STRUCTURE_INSTRUMENTS } from "./structure";
import { cyclesOf, position } from "./testing";

const open = (ticker: string, value: string, category = "ETF") =>
  position({ positionId: ticker, ticker, instrumentName: ticker, category, closedAt: null, value });

describe("buildStructure", () => {
  it("is null when nothing is held", () => {
    expect(buildStructure([], "0")).toBeNull();
    expect(buildStructure([], "-50")).toBeNull();
    expect(buildStructure(cyclesOf([position()]), "0")).toBeNull();
  });

  it("splits the value by instrument and class, with cash as its own class", () => {
    const s = buildStructure(cyclesOf([open("A.PL", "600"), open("B.US", "200", "Stock")]), "200")!;
    expect(s.total).toBe("1000.00");
    expect(s.instruments.map((i) => [i.ticker, i.share])).toEqual([
      ["A.PL", 60],
      ["B.US", 20],
    ]);
    expect(s.classes.map((c) => [c.assetClass, c.share])).toEqual([
      ["etf", 60],
      ["stock", 20],
      ["cash", 20],
    ]);
    expect(s.cash).toBe("200.00");
    expect(s.others).toBeNull();
  });

  it("ignores closed positions and negative cash", () => {
    const s = buildStructure(cyclesOf([open("A.PL", "100"), position({ ticker: "B.US" })]), "-40")!;
    expect(s.total).toBe("100.00");
    expect(s.cash).toBe("0.00");
    expect(s.instruments.map((i) => i.ticker)).toEqual(["A.PL"]);
    expect(s.classes.some((c) => c.assetClass === "cash")).toBe(false);
  });

  it("sums several open positions of one instrument", () => {
    const a = open("A.PL", "100");
    const b = { ...open("A.PL", "50"), positionId: "second" };
    expect(buildStructure(cyclesOf([a, b]), "0")!.instruments[0].value).toBe("150.00");
  });

  it("lists the largest instruments and groups the rest into others", () => {
    const count = STRUCTURE_INSTRUMENTS + 2;
    const positions = Array.from({ length: count }, (_, i) =>
      open(`T${String(i).padStart(2, "0")}.PL`, String(100 - i)),
    );
    const s = buildStructure(cyclesOf(positions), "0")!;
    expect(s.instruments).toHaveLength(STRUCTURE_INSTRUMENTS);
    expect(s.instruments[0].ticker).toBe("T00.PL");
    expect(s.others).toMatchObject({ count: 2, value: "179.00" });
  });
});
