import { expect, test } from "vitest";
import { needsOf, type Skill, stateOf } from "./skills.ts";

const skill = (id: number, needs: number[]): Skill => ({ id, name: `Skill ${id}`, cost: 1, hard: 2, needs });
const [first, second, third] = [skill(10, []), skill(38, [10]), skill(45, [10, 2, 999])];
const tree = { lanes: [{ kind: "utility" as const, skills: [first, second, third] }] };
const have = { abilities: [10], moves: [], story: [], wells: [] };

test("learned, open or shut", () => {
  expect([first, second, third].map((s) => stateOf(s, have))).toEqual(["have", "open", "shut"]);
  expect(stateOf(first, undefined)).toBe("unknown");
});

test("needs have names from the tree or from the moves, and strange ones are left out", () =>
  expect(needsOf(third, tree, have)).toEqual([
    { id: 10, name: "Skill 10", met: true },
    { id: 2, name: "Charge Flame", met: false },
  ]));
