import { expect, test } from "vitest";
import { closest, lessons } from "./magic.ts";
import type { Tables } from "./tables.ts";

const none = new Map<never, never>();
const tables: Tables = {
  rooms: none,
  backdrops: none,
  text: none,
  skills: none,
  monsters: none,
  names: new Map([
    [1, "Fast"],
    [2, "Slow"],
  ]),
  espers: new Map([
    [
      60,
      [
        { spell: 2, rate: 1 },
        { spell: 1, rate: 10 },
      ],
    ],
  ]),
};

test("counts the points left, rounded up, nearest first", () => {
  expect(lessons({ id: 1, esper: 60, skills: [[1, 55]] }, tables).map((l) => [l.name, l.points])).toEqual([
    ["Fast", 5],
    ["Slow", 100],
  ]);
});

test("learned spells go last and are never the closest", () => {
  const a = {
    id: 1,
    esper: 60,
    skills: [
      [1, 100],
      [2, 98],
    ] as [number, number][],
  };
  expect(lessons(a, tables).map((l) => l.points)).toEqual([2, 0]);
  expect(closest([{ id: 2, esper: 60 }, a], tables)?.member).toBe(a);
  expect(
    closest(
      [
        {
          id: 1,
          esper: 60,
          skills: [
            [1, 100],
            [2, 100],
          ],
        },
      ],
      tables,
    ),
  ).toBeUndefined();
});

test("no esper, no lessons", () => expect(lessons({ id: 1 }, tables)).toEqual([]));
