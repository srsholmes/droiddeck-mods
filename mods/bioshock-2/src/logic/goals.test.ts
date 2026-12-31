import { expect, test } from "vitest";
import { rowsOf } from "./goals.ts";

const goal = (depth: number, name: string, more = {}) => ({ depth, name, current: false, done: false, ...more });
const names = (list: ReturnType<typeof goal>[]) => rowsOf(list).map((r) => r.goal.name);

test("the group with the current goal is first, and done parts are last in theirs", () => {
  const list = [goal(0, "A"), goal(1, "A1"), goal(0, "B"), goal(1, "B1", { done: true }), goal(1, "B2", { current: true }), goal(0, "C")];
  expect(names(list)).toEqual(["B", "B2", "B1", "A", "A1", "C"]);
});
test("without a current goal the order stays, and a part without a goal is kept", () => {
  expect(names([goal(1, "lone"), goal(0, "A")])).toEqual(["lone", "A"]);
  expect(rowsOf([])).toEqual([]);
});
test("two goals of the same name have keys of their own", () => {
  const keys = rowsOf([goal(0, "A"), goal(0, "A")]).map((r) => r.key);
  expect(new Set(keys).size).toBe(2);
});
