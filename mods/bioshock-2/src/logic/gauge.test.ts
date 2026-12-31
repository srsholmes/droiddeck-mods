import { expect, test } from "vitest";
import { digits, full, low } from "./gauge.ts";

test("how full", () => {
  expect(full(50, 200)).toBe(0.25);
  expect(full(150, undefined)).toBe(1);
  expect(full(0, 0)).toBe(0);
  expect([low(24, 100), low(25, 100), low(30, 200)]).toEqual([true, false, true]);
});
test("digits stand on the right", () => {
  expect(digits(86, 3)).toEqual([" ", "8", "6"]);
  expect(digits(0, 3)).toEqual([" ", " ", "0"]);
  expect(digits(1200, 3)).toBeUndefined();
});
