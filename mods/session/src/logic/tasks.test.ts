import { expect, test } from "vitest";
import type { Mark } from "./level.ts";
import { inGroups, offersOf, tasksOf, type Mission } from "./tasks.ts";

const MARKS: Mark[] = [
  { kind: "quest", name: "Gardener", at: [[1, 1, 0]] },
  { kind: "challenge", name: "WallStart", at: [[2, 2, 0]] },
  { kind: "shop", at: [[3, 3, 0]] },
];
const mission = (id: string, steps: Mission["steps"], more: Partial<Mission> = {}): Mission => ({ id, title: id, level: "Town", steps, ...more });
const placeOf = (steps: Mission["steps"], more?: Partial<Mission>) => {
  const [t] = tasksOf([mission("a", steps, more)], "Town", MARKS);
  return [t!.at?.[0], t!.near];
};

test("the tracked one first, then those of this level, in the game's order", () => {
  const list = [mission("a", [], { level: "Mill" }), mission("b", []), mission("c", [], { level: "Mill", tracked: true }), mission("d", [])];
  expect(tasksOf(list, "Town").map((t) => t.id)).toEqual(["c", "b", "d", "a"]);
  expect(inGroups(tasksOf(list, "Town").slice(1)).map((g) => [g.level, g.tasks.length])).toEqual([["Town", 2], ["Mill", 1]]); // prettier-ignore
});

test("where to go: to somebody, to where the step is done, or to the shop for who keeps it", () => {
  expect(
    placeOf([
      { done: true, from: "WallStart" },
      { done: false, now: true, giver: "Gardener" },
    ]),
  ).toEqual([1, undefined]);
  expect(placeOf([{ done: false, now: true, from: "WallStart" }])).toEqual([2, undefined]);
  expect(placeOf([{ done: false, now: true, giver: "TownShopOwner" }])).toEqual([3, undefined]);
});
test("a step without a place leads to where the mission goes on, and says so", () => {
  expect(
    placeOf([
      { done: true, giver: "Gardener" },
      { done: false, now: true },
      { done: false, from: "WallStart" },
    ]),
  ).toEqual([2, true]);
  expect(
    placeOf([
      { done: true, giver: "Gardener" },
      { done: false, now: true },
    ]),
  ).toEqual([1, true]);
  expect(placeOf([{ done: false, now: true }])).toEqual([undefined, undefined]);
});
test("what goes on in another level has no place here", () => {
  expect(
    placeOf([
      { done: false, now: true, level: "Mill" },
      { done: false, giver: "Gardener" },
    ]),
  ).toEqual([undefined, undefined]);
  expect(placeOf([{ done: false, now: true, giver: "Gardener" }], { level: "Mill" })).toEqual([undefined, undefined]);
});

test("every step says something, and a mission without words goes by its name in the game's lists", () => {
  const [t] = tasksOf([mission("QD_RedWall", [{ done: false, giver: "X" }, { done: false, from: "WallStart" }, { done: false }], { title: undefined })], "Town"); // prettier-ignore
  expect(t!.title).toBe("Red wall");
  expect(t!.steps.map((s) => s.text)).toEqual(["Talk to somebody", "Wall", "The game gives no words for this"]);
  expect(t!.steps.map((s) => s.now)).toEqual([true, false, false]);
});

test("what can be picked up is where its giver stands; nobody there, no mark", () => {
  const offers = [{ id: "a", giver: "Gardener", title: "Dig" }, { id: "b", giver: "Nobody" }]; // prettier-ignore
  expect(offersOf(offers, MARKS)).toEqual([{ id: "a", title: "Dig", text: undefined, at: [1, 1, 0] }]);
  expect(offersOf(undefined, MARKS)).toEqual([]);
});
