import { expect, test } from "vitest";
import { lifeAdvice } from "./life-advice.ts";

test("warns only when life is low", () => {
  expect(lifeAdvice(29, 100)).toBe("Heal before the next room");
  expect(lifeAdvice(30, 100)).toBeUndefined();
});
