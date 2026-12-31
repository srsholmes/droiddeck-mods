import { expect, test } from "vitest";
import { isLow, share } from "./vitals.ts";

test("low is a quarter or less, and never a guess", () => {
  expect(isLow(25, 100)).toBe(true);
  expect(isLow(26, 100)).toBe(false);
  expect(isLow(undefined, 100)).toBe(false);
  expect(isLow(10, undefined)).toBe(false);
  expect(isLow(0, 0)).toBe(false);
});

test("the tube is never fuller than full", () => {
  expect(share(50, 200)).toBe(0.25);
  expect(share(120, 100)).toBe(1);
  expect(share(undefined, 100)).toBe(0);
  expect(share(10, undefined)).toBe(0);
});
