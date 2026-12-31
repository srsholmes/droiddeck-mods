import { expect, test } from "vitest";
import { isAPlus, missing, seconds } from "./time.ts";

test("times read as in the game, minutes only when needed", () => {
  expect([0.5, 9.876, 59.999, 75.5, 600].map(seconds)).toEqual(["0.50", "9.88", "1:00.00", "1:15.50", "10:00.00"]);
});
test("an A+ is a time under the A+ time, not the same time", () => {
  expect(isAPlus(9.99, 10)).toBe(true);
  expect(isAPlus(10, 10)).toBe(false);
});
test("what is missing is never told as nothing", () => {
  expect(missing(9.99, 10)).toBeUndefined();
  expect(missing(10, 10)).toBe(0.01);
  expect(missing(10.001, 10)).toBe(0.01);
  expect(missing(12.5, 10)).toBe(2.5);
  expect(missing(10.3, 10)).toBe(0.3); // not 0.31 for want of a clean float
  expect(missing(15.7131, 3)).toBe(12.71); // 15.71 and 3.00 are beside it
});
