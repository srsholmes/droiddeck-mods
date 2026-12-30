import { expect, test } from "vitest";
import { fitText } from "./fit.ts";

test("whole points only, between the limits", () => {
  expect(fitText("Short", 1200, 7, 4)).toBe(7);
  expect(fitText("Twenty-five letters here.", 1200, 7, 4)).toBe(6);
  expect(fitText("x".repeat(80), 1200, 7, 4)).toBe(4);
  expect(fitText("", 1200, 7, 4)).toBe(7);
});
