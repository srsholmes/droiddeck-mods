import { describe, expect, it } from "vitest";
import { between, type Spot3 } from "./place.ts";

describe("between", () => {
  const [a, b]: [Spot3, Spot3] = [
    [0, 10, 2],
    [10, -10, 4],
  ];
  it("goes straight from one place to the other", () => {
    expect(between(a, b, 0)).toEqual(a);
    expect(between(a, b, 0.25)).toEqual([2.5, 5, 2.5]);
  });
  it("ends at the very object, however late it is: then nothing is drawn again", () => {
    expect(between(a, b, 1)).toBe(b);
    expect(between(a, b, 7)).toBe(b);
  });
});
