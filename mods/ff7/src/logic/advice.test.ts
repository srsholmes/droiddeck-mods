import { expect, test } from "vitest";
import { stretchAt } from "../data/missables.ts";
import { madeUpTables } from "../testing/made-up.ts";
import { enemyNames, focusOf, fromBehind, leanings, list, tipFor, type Battle, type EnemyType, type Party } from "./advice.ts";
import { learned, readTables } from "./tables.ts";

const raw = madeUpTables();
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const tables = readTables({ attacks: b64(raw.attacks), materia: b64(raw.materia) })!;
const enemy = (elements: [number, number][], more: Partial<EnemyType> = {}): EnemyType => ({ type: 0, name: "Walker", level: 1, elements, loot: [], ...more });
const member = (slot: number, materia: [number, number, number][], mp = 99): Party["members"][number] => ({
  slot,
  id: slot,
  level: 9,
  hp: 100,
  maxHp: 100,
  mp,
  maxMp: 99,
  weapon: 0,
  armour: 0,
  materia,
});
const [FIRE, ICE, LIGHTNING] = [0, 1, 2];

test("materia teach by AP", () => {
  expect(learned(tables, 51, 0)).toEqual([33]);
  expect(learned(tables, 51, 18000)).toEqual([33, 34, 35]);
  expect(learned(tables, 51, 0xffffff)).toEqual([33, 34, 35]);
  expect(learned(tables, 5, 0)).toEqual([]);
});

test("picks the strongest spell on the weak point that someone can pay for", () => {
  const weak = enemy([[LIGHTNING, 2]]);
  expect(tipFor(weak, [member(0, [[0, 51, 0]]), member(1, [[0, 51, 2500]])], [], tables)).toMatchObject({
    kind: "spell",
    attack: 34,
    member: 1,
    element: "Lightning",
  });
  expect(tipFor(weak, [member(0, [[0, 51, 0]]), member(1, [[0, 51, 2500]], 10)], [], tables)).toMatchObject({ attack: 33 });
  // MP and HP of the fight count, not those of the save
  expect(tipFor(weak, [member(0, [[0, 51, 0]])], [{ slot: 0, hp: 0, maxHp: 100, mp: 99, atb: 0, limit: false }], tables)).toEqual({
    kind: "nobody",
    elements: ["Lightning"],
  });
  expect(tipFor(weak, [member(0, [[0, 51, 0]])], [{ slot: 0, hp: 50, maxHp: 100, mp: 1, atb: 0, limit: false }], tables)).toMatchObject({ kind: "nobody" });
});

test("a summon only when there is no spell", () => {
  const weak = enemy([[LIGHTNING, 2]]);
  expect(tipFor(weak, [member(0, [[0, 77, 0], [1, 51, 0]])], [], tables)).toMatchObject({ attack: 33 }); // prettier-ignore
  expect(tipFor(weak, [member(0, [[0, 77, 0]])], [], tables)).toMatchObject({ attack: 59 });
});

test("never advises what heals it, and says when it does not know", () => {
  expect(tipFor(enemy([[FIRE, 6]]), [member(0, [[0, 49, 0]])], [], tables)).toEqual({ kind: "no weakness" });
  expect(tipFor(enemy([[ICE, 2]]), [member(0, [[0, 49, 0]])], [], tables)).toEqual({ kind: "nobody", elements: ["Ice"] });
  expect(tipFor(enemy([[ICE, 2]]), [], [], undefined)).toEqual({ kind: "unknown", elements: ["Ice"] });
  expect(tipFor(enemy([[ICE, 2]]), [], [], tables)).toEqual({ kind: "unknown", elements: ["Ice"] });
  expect(leanings(enemy([[FIRE, 6], [ICE, 4], [LIGHTNING, 5], [15, 2]]))).toEqual({ weak: [], half: ["Ice"], none: ["Lightning"], heals: ["Fire"] }); // prettier-ignore
});

test("the toughest standing enemy, or the tapped one while it stands", () => {
  const battle: Battle = {
    party: [],
    types: [enemy([]), enemy([], { type: 1, name: "Boss" })],
    enemies: [
      { slot: 4, type: 0, hp: 5, maxHp: 10 },
      { slot: 5, type: 1, hp: 90, maxHp: 100 },
      { slot: 6, type: 0, hp: 0, maxHp: 10 },
    ],
  };
  expect(focusOf(battle, undefined)?.slot).toBe(5);
  expect(focusOf(battle, 4)?.slot).toBe(4);
  expect(focusOf(battle, 6)?.slot).toBe(5);
  expect([...enemyNames(battle).values()]).toEqual(["Walker A", "Boss", "Walker B"]);
});

test("small words", () => {
  expect(list(["Fire", "Ice", "Wind"])).toBe("Fire, Ice and Wind");
  expect(fromBehind(enemy([], { back: 40 }))).toBe(5);
  expect(fromBehind(enemy([], { back: 16 }))).toBeUndefined();
  expect(stretchAt(259)).toBeUndefined();
  expect(stretchAt(260)?.things).toHaveLength(3);
  expect(stretchAt(332)).toBeUndefined();
});
