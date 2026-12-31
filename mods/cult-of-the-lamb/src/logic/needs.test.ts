import { expect, test } from "vitest";
import type { Follower, Trouble } from "../protocol.ts";
import { byNeed, counts, doing, inNeed, lineOf } from "./needs.ts";

const f = (name: string, troubles: Trouble[] = [], more: Partial<Follower> = {}): Follower => ({ id: name.length, name, troubles, ...more });

test("the worst trouble comes first, then names", () => {
  const list = [f("Wren"), f("Bo", ["tired"]), f("Ash"), f("Cy", ["hungry", "ill"]), f("Di", ["dissenting"])];
  expect(byNeed(list).map((x) => x.name)).toEqual(["Di", "Cy", "Bo", "Ash", "Wren"]);
});

test("only who can be helped now needs the player", () => {
  const list = [f("Bo", ["tired"]), f("Cy", ["ill"]), f("Di", ["starving"], { away: "mission" }), f("Ed", ["hungry"])];
  expect(inNeed(list).map((x) => x.name)).toEqual(["Cy", "Ed"]);
});

test("counts leave out who is away and what nobody has", () => {
  const list = [f("Bo", ["hungry"]), f("Cy", ["ill", "hungry"]), f("Di", ["ill"], { away: "mission" })];
  expect(counts(list)).toEqual([
    { trouble: "ill", many: 1 },
    { trouble: "hungry", many: 2 },
  ]);
});

test("one line says the worst, even if it was not sent first", () => {
  expect(lineOf(f("A", ["tired", "ill"]))).toEqual({ text: "Ill", bad: true });
  expect(lineOf(f("A", ["tired"]))).toEqual({ text: "Tired", bad: false });
  expect(lineOf(f("A", ["ill"], { away: "mission" }))).toEqual({ text: "On a mission", bad: false });
  expect(lineOf(f("A", [], { task: "Farm" }))).toEqual({ text: "Farming", bad: false });
  expect(lineOf(f("A"))).toEqual({ text: "Well", bad: false });
});

test("a task of a newer game is not shown by its code name", () => {
  expect(doing(f("A", [], { task: "PolishHalo" }))).toBe("Busy");
  expect(doing(f("A", [], { task: "None" }))).toBeUndefined();
});

test("a prisoner still gets hungry, but may preach; someone on a mission is out of reach", () => {
  const who = (away: "prison" | "mission", ...troubles: ("starving" | "dissenting")[]) => ({ id: 1, name: "A", away, troubles });
  expect(inNeed([who("prison", "starving", "dissenting")])).toHaveLength(1);
  expect(lineOf(who("prison", "dissenting", "starving"))).toEqual({ text: "Starving", bad: true });
  expect(lineOf(who("prison", "dissenting"))).toEqual({ text: "In prison", bad: false });
  expect(inNeed([who("mission", "starving")])).toHaveLength(0);
});

test("some things they do are trouble themselves", () => {
  const thief = { id: 1, name: "A", troubles: ["tired" as const], task: "StealFromPlayer" };
  expect(inNeed([thief])).toHaveLength(1);
  expect(lineOf(thief)).toEqual({ text: "Stealing", bad: true });
});
