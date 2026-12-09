import { describe, expect, it } from "vitest";
import { niceScale, tickIndices } from "./chart-scale";

describe("niceScale", () => {
  it("extends the range to round numbers", () => {
    expect(niceScale(0, 8700)).toEqual({ min: 0, max: 10000, ticks: [0, 5000, 10000] });
  });
  it("handles negative and mixed ranges", () => {
    const scale = niceScale(-120, 340);
    expect(scale.min).toBeLessThanOrEqual(-120);
    expect(scale.max).toBeGreaterThanOrEqual(340);
    expect(scale.ticks).toContain(0);
  });
  it("gives clean decimals for small ranges", () => {
    expect(niceScale(0, 0.5).ticks).toEqual([0, 0.2, 0.4, 0.6]);
  });
  it("copes with a flat range", () => {
    expect(niceScale(0, 0)).toEqual({ min: 0, max: 1, ticks: [0, 1] });
    const flat = niceScale(100, 100);
    expect(flat.min).toBeLessThan(100);
    expect(flat.max).toBeGreaterThan(100);
  });
});

describe("tickIndices", () => {
  it("returns every index for a short series and none for an empty one", () => {
    expect(tickIndices(3, 5)).toEqual([0, 1, 2]);
    expect(tickIndices(0, 5)).toEqual([]);
  });
  it("spreads labels evenly including both ends", () => {
    expect(tickIndices(101, 5)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe("niceScale guards", () => {
  it("swaps a reversed range", () => {
    expect(niceScale(10, 0)).toEqual(niceScale(0, 10));
  });
  it("falls back to a usable axis for non-finite input", () => {
    expect(niceScale(Number.NaN, 5)).toEqual({ min: 0, max: 1, ticks: [0, 1] });
    expect(niceScale(0, Number.POSITIVE_INFINITY).ticks).toEqual([0, 1]);
  });
  it("tickIndices with fewer than two labels does not divide by zero", () => {
    expect(tickIndices(10, 1)).toEqual([0]);
    expect(tickIndices(10, 0)).toEqual([0]);
  });
});
