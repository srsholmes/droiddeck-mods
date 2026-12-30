import { expect, test } from "vitest";
import { CHAPTERS } from "../data/chapters.ts";
import { BOSS, numberOf, recordOf, samePlace } from "./levels.ts";

test("every level has a record of its own, 0 to 312", () => {
  const all = CHAPTERS.flatMap((c) => [
    ...[0, 1].flatMap((world) => Array.from({ length: c.size }, (_, level) => recordOf({ chapter: c.number, world, level }))),
    ...Array.from({ length: c.warpZones * 3 }, (_, i) => recordOf({ chapter: c.number, world: 2 + Math.floor(i / 3), level: i % 3 })),
  ]);
  expect(all).toHaveLength(310);
  expect(new Set(all).size).toBe(310);
  expect(all).not.toContain(undefined);
  expect(Math.max(...(all as number[]))).toBe(312);
});
test("known records", () => {
  expect(recordOf({ chapter: 2, world: 0, level: 0 })).toBe(52);
  expect(recordOf({ chapter: 1, world: 1, level: 19 })).toBe(39);
  expect(recordOf({ chapter: 1, world: 2, level: 0 })).toBe(40);
  expect(recordOf({ chapter: 5, world: 3, level: 2 })).toBe(312);
  expect(recordOf({ chapter: 7, world: 1, level: 0 })).toBe(290);
});
test("bosses, glitch levels and nonsense have none", () => {
  for (const place of [
    { chapter: 1, world: 0, level: BOSS },
    { chapter: 1, world: 6, level: 0 },
    { chapter: 6, world: 0, level: 5 },
    { chapter: 7, world: 2, level: 0 },
    { chapter: 9, world: 0, level: 0 },
    { chapter: 1, world: 0, level: -1 },
  ])
    expect(recordOf(place)).toBeUndefined();
});
test("the number a player knows a level by", () => {
  expect([
    { chapter: 3, world: 0, level: 11 },
    { chapter: 3, world: 1, level: 11 },
    { chapter: 3, world: 4, level: 1 },
    { chapter: 3, world: 0, level: BOSS },
    { chapter: 3, world: 6, level: 0 },
  ].map(numberOf)).toEqual(["3-12", "3-12X", "3 Zone 3-2", "3 Boss", "3 Glitch"]); // prettier-ignore
  expect(samePlace(undefined, undefined)).toBe(false);
});
