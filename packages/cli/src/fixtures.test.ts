import { expect, test } from "vitest";
import { isStep } from "./fixtures.ts";

test("preview steps are told apart from messages", () => {
  expect(isStep('{"wait":500}')).toBe(true);
  expect(isStep('{"tap":"Map"}')).toBe(true);
  expect(isStep('{"tap":true}')).toBe(false);
  expect(isStep('{"t":"run","v":1,"session":"a","seq":1}')).toBe(false);
  expect(isStep("not json")).toBe(false);
});
