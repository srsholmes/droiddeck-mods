import { expect, test } from "vitest";
import { fraction } from "./fraction.ts";

test("stays between 0 and 1", () => {
  expect(fraction(50, 200)).toBe(0.25);
  expect(fraction(300, 200)).toBe(1);
  expect(fraction(-5, 200)).toBe(0);
  expect(fraction(5, 0)).toBe(0);
});
