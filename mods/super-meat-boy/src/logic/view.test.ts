import { expect, test } from "vitest";
import { resultHere, verdict } from "./view.ts";

const result = { active: true as const, chapter: 1, world: 0, level: 2, time: 9.5 };

test("a result belongs to its level", () => {
  expect(resultHere(result, { chapter: 1, world: 0, level: 2 })).toBe(result);
  expect(resultHere(result, { chapter: 1, world: 1, level: 2 })).toBeUndefined();
  expect(resultHere({ active: false }, { chapter: 1, world: 0, level: 2 })).toBeUndefined();
});
test("an unknown earlier time is not called the first", () => {
  expect(verdict(result, 10)).toEqual({ words: "Done", aPlus: true, firstAPlus: false });
});
test("what a time is worth", () => {
  expect(verdict({ ...result, first: true }, 10)).toEqual({ words: "First time", aPlus: true, firstAPlus: true });
  expect(verdict({ ...result, before: 11 }, 10)).toEqual({ words: "New best", by: 1.5, aPlus: true, firstAPlus: true });
  expect(verdict({ ...result, before: 9.75 }, 10)).toEqual({ words: "New best", by: 0.25, aPlus: true, firstAPlus: false });
  expect(verdict({ ...result, before: 9 }, 10)).toEqual({ words: "Not your best", by: 0.5, aPlus: true, firstAPlus: false });
  expect(verdict({ ...result, before: 9.5 }, undefined)).toEqual({ words: "Not your best", by: 0, aPlus: undefined, firstAPlus: false });
});
