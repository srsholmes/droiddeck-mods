import { expect, test } from "vitest";
import { foundText, groundOf, levelOf, marksOf, playedIn } from "./level.ts";

/** In tenths of a metre as the game tells it: X up, Y to the right. */
const box = (kind: number, x: number, y: number, a: number, b: number, low: number, high: number) => [x, y, a, b, 0, low, high, kind];
const of = (...boxes: number[][]) => ({ boxes: boxes.flat(), green: [] });

test("what lies flat is ground, what can be skated stands on it, and the rest are houses", () => {
  const l = levelOf(of(box(3, 0, 0, 500, 400, -5, 0), box(4, 0, 0, 20, 10, 0, 12), box(1, 300, 0, 80, 80, 0, 200), box(5, 0, 50, 20, 0, 0, 90)));
  expect([l.ground, l.things, l.houses].map((x) => x.map((s) => s.kind))).toEqual([["paved"], ["stairs", "rail"], ["house"]]);
  expect(l.houses[0]).toMatchObject({ x: 0, y: -30, a: 8, high: 20 });
});

test("a town on a hill: heights count from the ground around", () => {
  const up = levelOf(of(box(3, 0, 0, 500, 400, 395, 400), box(7, 0, 0, 10, 3, 400, 405)), [[0, 0, 40]]);
  expect(up.things[0]!.high).toBeCloseTo(0.5);
  expect(up.things[0]!.low).toBe(0);
  expect(up.ground).toHaveLength(1);
});

test("far from every mark the ground is as high as at the nearest one: a street up a hill is no house", () => {
  const up = levelOf(of(box(2, 1000, 0, 100, 900, 198, 200)), [[0, 0, 0], [5, 0, 0], [0, 5, 0], [0, -20, 20]]); // prettier-ignore
  expect([up.ground.length, up.houses.length]).toEqual([1, 0]);
});
test("what is marked along its top says nothing about the ground", () => {
  const marks = [{ kind: "challenge" as const, at: [[0, 0, 0] as const] }, { kind: "ledge" as const, at: [[0, 2, 1] as const] }, { kind: "rail" as const, at: [[2, 0, 1] as const] }]; // prettier-ignore
  expect(groundOf(marks)).toEqual([[0, 0, 0]]);
  expect(levelOf(of(box(6, -20, 0, 20, 5, 0, 10)), groundOf(marks)).things[0]!.high).toBeCloseTo(1);
});

test("parts of one house are painted together from below, and have one colour", () => {
  const l = levelOf(of(box(1, 0, 0, 90, 90, 0, 100), box(1, 0, 0, 90, 90, 100, 200), box(1, 500, 0, 90, 90, 0, 150), box(1, 0, 181, 90, 90, 0, 205)));
  expect(l.houses.map((s) => s.high)).toEqual([15, 10, 20, 20.5]); // X up: the one at 500 is farther up on the map
  expect(l.houses[1]!.hue).toBe(l.houses[2]!.hue);
  expect(l.houses[3]!.hue).toBe(l.houses[2]!.hue);
  expect(l.houses[0]!.hue).not.toBe(l.houses[2]!.hue);
});

test("a kind this page does not know yet is a plain shape", () => expect(levelOf(of(box(99, 0, 0, 10, 10, 0, 5))).things[0]!.kind).toBe("plain"));

test("trees and bushes", () => {
  const l = levelOf({ boxes: [], green: [0, 0, 30, 0, 80, 10, 10, 8, 0, 9] });
  expect([l.trees.length, l.bushes.length, l.trees[0]!.r]).toEqual([1, 1, 3]);
});

test("the map reaches around what the game marks, or around most of the shapes", () => {
  const l = levelOf(of(box(3, 0, 0, 300, 300, 0, 1), box(0, 9000, 9000, 900, 900, 0, 1)));
  expect(playedIn(l, [[0, 0, 0], [100, 0, 0], [0, 50, 0]])).toEqual({ left: -45, right: 145, top: -45, bottom: 95 }); // prettier-ignore
  expect(playedIn(l, [])).toMatchObject({ left: -10, right: 10 });
  expect(playedIn(levelOf(of()), [])).toBeUndefined();
});

test("a way with a name is a place of the game's own map", () => {
  const list = [{ kind: "way" as const, points: [10, 20, 0], name: "Old Square" }, { kind: "way" as const, points: [0, 0, 0] }, { kind: "rail" as const, points: [] }]; // prettier-ignore
  expect(marksOf({ list })).toEqual([{ kind: "stop", name: "Old Square", at: [[2, -1, 0]] }, { kind: "way", name: undefined, at: [[0, 0, 0]] }]); // prettier-ignore
});

test("Setup says how many shapes there are", () => {
  const s = { level: "A", state: "done" as const, ...of(box(0, 0, 0, 1, 1, 0, 1)) };
  expect(foundText(s)).toBe("1 shapes");
  expect(foundText({ ...s, boxes: [] })).toContain("nothing");
  expect(foundText({ ...s, state: "reading" })).toBe("reading now, 1 shapes so far");
  expect(foundText({ ...s, state: "off", note: "why" })).toBe("not read: why");
});
