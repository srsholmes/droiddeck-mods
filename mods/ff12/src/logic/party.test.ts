import { expect, test } from "vitest";
import { elements, health, known, statuses, told } from "./party.ts";

test("statuses: the bad ones first, those that are told elsewhere left out", () => {
  const names = { statuses: new Map([[0, { name: "Down", bad: true }], [3, { name: "Quick", bad: false }], [31, { name: "?", bad: true }], [5, { name: "Hushed", bad: true }]]) } as never; // prettier-ignore
  expect(statuses((1 << 0) | (1 << 3) | (1 << 5) | (1 << 7) | (1 << 31), names).map((s) => s.name)).toEqual(["Hushed", "Quick"]);
  expect(statuses(255, undefined)).toEqual([]);
});
test("elements have names without the files, too", () => {
  expect(elements(0b1000_0101, undefined)).toEqual(["Fire", "Ice", "Dark"]);
  expect(elements(1, { elements: new Map([[0, "Ember"]]) } as never)).toEqual(["Ember"]);
});
test("health", () => {
  expect([0, 24, 25, 49, 50, 100].map((hp) => health(hp, 100))).toEqual(["down", "low", "hurt", "hurt", "well", "well"]);
});
test("only who has joined or is here has a page: the others would be a spoiler", () => {
  const joined = [0, 1, 2, 3, 4, 5, 6].map((id) => ({ id, joined: id === 5 || id === 6 }));
  expect(known([0, 1, 2, 3, 4, 5, 6], joined, [{ id: 0 }, { id: 6 }])).toEqual([0, 5]);
  expect(known([0, 1], undefined, undefined)).toEqual([]);
});
test("KO and the rest that is told elsewhere are no unknown status", () => {
  expect([told(1), told((1 << 29) | (1 << 31)), told(3), told(0)]).toEqual([false, false, true, false]);
});
