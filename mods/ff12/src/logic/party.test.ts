import { expect, test } from "vitest";
import { elements, health, statuses } from "./party.ts";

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
