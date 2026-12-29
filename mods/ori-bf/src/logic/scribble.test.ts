import { expect, test } from "vitest";
import { boughAt, branch, grass, leaves, SWING } from "./scribble.ts";

test("the same drawing every time, without broken numbers", () => {
  expect(grass(3, 538, 20, 18)).toBe(grass(3, 538, 20, 18));
  const all = grass(3, 538, 20, 18) + JSON.stringify(branch(5, 0, 0, 0.4, 90, 8)) + JSON.stringify(leaves(9, 460, () => 30));
  expect(all).not.toMatch(/NaN|undefined|Infinity|null/);
  expect(branch(5, 0, 0, 0.4, 90, 8).length).toBeLessThan(60);
});

test("the bough passes through the skills: low, high, low", () => {
  expect([0.5, 1.5, 2.5].map((i) => boughAt(i * 46, 46, 30))).toEqual([30 + SWING, 30 - SWING, 30 + SWING]);
});
