import { expect, test } from "vitest";
import { countOf, nowOf } from "./goals.ts";

const goal = (name: string, active = false) => ({ name, part: false, active });

test("the followed goal is named; without one, only a single goal is", () => {
  expect(nowOf([goal("a"), goal("b", true)])?.name).toBe("b");
  expect(nowOf([goal("a")])?.name).toBe("a");
  expect(nowOf([goal("a"), goal("b")])).toBeUndefined();
  expect(nowOf([])).toBeUndefined();
});

test("only goals that count have a count", () => {
  expect(countOf({ ...goal("a"), done: 2, of: 5 })).toBe("2 of 5");
  expect(countOf({ ...goal("a"), of: 3 })).toBe("0 of 3");
  expect(countOf({ ...goal("a"), done: 0, of: 1 })).toBeUndefined();
});
