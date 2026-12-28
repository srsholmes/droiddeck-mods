import { expect, test } from "vitest";
import { advice, bestAttack, effects, firstEnemy, steal, type Member } from "./battle.ts";
import type { Tables } from "./tables.ts";

const none = new Map<never, never>();
const tables: Tables = {
  rooms: none,
  backdrops: none,
  espers: none,
  text: none,
  names: new Map([[32, "Gas"]]),
  skills: new Map([
    [1, { name: "Spark", element: 1, power: 20, mp: 4, kind: "magic" }],
    [2, { name: "Blaze", element: 1, power: 60, mp: 20, kind: "magic" }],
    [3, { name: "Fire Fist", element: 1, power: 40, mp: 0, kind: "blitz" }],
  ]),
  monsters: new Map([
    [10, { boss: true, level: 1, hp: 1, res: [[1, 1]], steal: { common: "Ring" } }],
    [11, { boss: false, level: 1, hp: 1, res: [[6, 401]], steal: { common: "Potion" } }],
    [
      12,
      {
        boss: false,
        level: 1,
        hp: 1,
        res: [
          [1, 4],
          [2, 2],
          [3, 3],
        ],
        steal: {},
      },
    ],
  ]),
};
const mage: Member = {
  id: 1,
  name: "A",
  hp: 10,
  mp: 30,
  commands: [7],
  skills: [
    [1, 100],
    [2, 100],
  ],
};
const thief: Member = { id: 2, name: "B", hp: 10, mp: 0, commands: [10] };
const enemy = (id: number, more = {}) => ({ uid: 1, id, hp: 5, maxHp: 5, ...more });
const bag = new Map<number, number>();

test("live weaknesses win over the table", () => {
  expect(effects(enemy(10), tables)?.get(1)).toBe("weak");
  expect(effects(enemy(10, { res: [[2, 4]] }), tables)).toEqual(new Map([[2, "absorbs"]]));
  expect(effects(enemy(12), tables)).toEqual(
    new Map([
      [1, "absorbs"],
      [2, "half"],
      [3, "immune"],
    ]),
  );
  expect(effects(enemy(999), tables)).toBeUndefined();
});

test("offers the strongest attack that can be paid for", () => {
  expect(bestAttack(enemy(10), [mage], bag, tables)?.what).toBe("Blaze");
  expect(bestAttack(enemy(10), [{ ...mage, mp: 10 }], bag, tables)?.what).toBe("Spark");
  expect(bestAttack(enemy(10), [{ ...mage, mp: undefined }], bag, tables)).toBeUndefined();
});

test("never offers a spell still being learned, a fallen member, or a missing command", () => {
  expect(bestAttack(enemy(10), [{ ...mage, skills: [[2, 99]] }], bag, tables)).toBeUndefined();
  expect(bestAttack(enemy(10), [{ ...mage, hp: 0 }], bag, tables)).toBeUndefined();
  expect(bestAttack(enemy(10), [{ ...mage, commands: [10] }], bag, tables)).toBeUndefined();
  expect(bestAttack(enemy(10), [{ ...mage, commands: [15], skills: [[3, 100]] }], bag, tables)?.what).toBe("Fire Fist");
});

test("Bioblaster needs Tools and the tool itself", () => {
  const edgar = { id: 5, hp: 1, commands: [14] };
  expect(bestAttack(enemy(11), [edgar], new Map([[32, 1]]), tables)?.what).toBe("Gas");
  expect(bestAttack(enemy(11), [edgar], bag, tables)).toBeUndefined();
});

test("a boss is robbed first, once, and only by a living thief", () => {
  expect(advice(enemy(10, { robbed: false }), [mage, thief], bag, tables).kind).toBe("steal");
  expect(advice(enemy(10, { robbed: true }), [mage, thief], bag, tables).kind).toBe("attack");
  expect(advice(enemy(10), [mage, thief], bag, tables).kind).toBe("attack");
  expect(advice(enemy(10, { robbed: false }), [mage, { ...thief, hp: 0 }], bag, tables).kind).toBe("attack");
  expect(advice(enemy(11, { robbed: false }), [thief], bag, tables).kind).toBe("none");
});

test("nothing to steal is not the same as not known", () => {
  expect(steal(enemy(12), [thief], tables)).toBeUndefined();
  expect(steal(enemy(10), [thief], tables)?.done).toBeUndefined();
});

test("shows the boss first, then who has most HP, never the fallen", () => {
  const list = [enemy(11, { uid: 1, hp: 90 }), enemy(10, { uid: 2, hp: 5 }), enemy(11, { uid: 3, hp: 99 })];
  expect(firstEnemy(list, tables)?.uid).toBe(2);
  expect(firstEnemy([list[0]!, { ...list[1]!, hp: 0 }, list[2]!], tables)?.uid).toBe(3);
  expect(firstEnemy([])).toBeUndefined();
});
