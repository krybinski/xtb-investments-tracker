import { describe, expect, it } from "vitest";
import { chunk } from "./chunk";

describe("chunk", () => {
  it("splits into batches, the last one possibly shorter", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it("returns one batch when the size is not smaller than the input", () => {
    expect(chunk([1, 2], 2)).toEqual([[1, 2]]);
    expect(chunk([1, 2], 10)).toEqual([[1, 2]]);
  });
  it("returns nothing for an empty array and does not mutate the input", () => {
    const input = [1, 2, 3];
    expect(chunk([], 3)).toEqual([]);
    chunk(input, 2);
    expect(input).toEqual([1, 2, 3]);
  });
});
