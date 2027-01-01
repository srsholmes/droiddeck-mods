import { expect, test } from "vitest";
import { isLow } from "./low.ts";

test("25 is still yellow in the game, 24 is red", () => {
  expect(isLow(25)).toBe(false);
  expect(isLow(24)).toBe(true);
  expect(isLow(0)).toBe(true);
});
