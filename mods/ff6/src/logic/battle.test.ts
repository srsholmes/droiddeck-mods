import { expect, test } from "vitest";
import { advice, bestAttack, effects, firstEnemy, inReach, steal, type Member } from "./battle.ts";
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

test("Magitek armour: its beams cost no MP, and are there only for who rides it", () => {
  const armour: Tables = {
    ...tables,
    skills: new Map([
      ...tables.skills,
      [548, { name: "Heat Ray", element: 1, power: 61, mp: 0, kind: "magitek" }],
      [551, { name: "Fumes", element: 6, power: 60, mp: 0, kind: "magitek", hits: "enemies" }],
    ]),
  };
  const rider: Member = { ...mage, armour: true, commands: [1, 26, 7], skills: [...mage.skills!, [548, 100], [551, 100]] };
  expect(bestAttack(enemy(10), [rider], bag, armour)?.what).toBe("Heat Ray");
  expect(bestAttack(enemy(11), [rider], bag, armour)?.what).toBe("Fumes");
  expect(bestAttack(enemy(11), [rider], bag, armour, true)).toBeUndefined();
  expect(bestAttack(enemy(11), [{ ...rider, armour: undefined }], bag, armour)).toBeUndefined();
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

test("who cannot be aimed at waits, unless nobody else is left", () => {
  const boss = enemy(10, { uid: 1, hp: 90, hidden: true });
  const other = enemy(11, { uid: 2 });
  expect(firstEnemy([boss, other], tables)?.uid).toBe(2);
  expect(firstEnemy([boss, { ...other, hp: 0 }], tables)?.uid).toBe(1);
  expect(inReach([boss, other, { ...other, uid: 3, hp: 0 }]).map((e) => e.uid)).toEqual([2]);
});

/** The game's own fights in parts, as [monster.csv id, HP]. */
const parts = (...list: [id: number, hp: number][]) => list.map(([id, hp], i) => ({ uid: i + 1, id, hp, maxHp: hp }));
const bosses: Tables = {
  ...tables,
  skills: new Map([...tables.skills, [4, { name: "Fire Wave", element: 1, power: 90, mp: 0, kind: "blitz", hits: "enemies" }]]),
  monsters: new Map(
    [257, 258, 310, 309, 276, 326, 328, 287, 329].map((id) => [id, { boss: id !== 258 && id !== 310, level: 1, hp: 1, res: [[1, 1]], steal: {} }]),
  ),
};

test("a boss in parts opens on the part to hit, however the HP stands", () => {
  const first = (...list: [number, number][]) => firstEnemy(parts(...list), bosses)?.id;
  expect(first([309, 1600], [257, 50000])).toBe(309); // Ymir: the head, not the shell
  expect(first([310, 9845], [258, 9230])).toBe(310); // Angler Whelk
  expect(first([310, 200], [258, 9230])).toBe(310);
  expect(first([287, 56000], [329, 30000])).toBe(329); // Chadarnook: the demon, not the lady
  expect(first([276, 8000], [328, 3000], [326, 3300])).toBe(326); // Air Force: Laser Gun, then Missile Bay, then the body
  expect(first([276, 8000], [328, 3000], [326, 0])).toBe(328);
  expect(first([276, 8000], [328, 0], [326, 0])).toBe(276);
});

test("never says to hit a part that is to be left alone", () => {
  for (const [shell, head] of [
    [257, 309],
    [258, 310],
    [287, 329],
  ] as const) {
    const both = parts([head, 100], [shell, 9000]);
    expect(advice(both[1]!, [mage], bag, bosses, both).kind).toBe("hold");
    expect(advice(both[0]!, [mage], bag, bosses, both).kind).toBe("attack");
    // The head has gone into the shell: the page turns to the shell and says to leave it alone.
    const hiding = [{ ...both[0]!, hidden: true }, both[1]!];
    expect(advice(firstEnemy(hiding, bosses)!, [mage], bag, bosses, hiding).kind).toBe("hold");
    // The game lists only the shell; or the head has fallen and the shell is all that is left.
    expect(advice(both[1]!, [mage], bag, bosses, [both[1]!]).kind).toBe("hold");
    expect(advice(both[1]!, [mage], bag, bosses, parts([head, 0], [shell, 9000])).kind).toBe("attack");
  }
});

test("offers nothing that hits all enemies while one of them is to be left alone", () => {
  const monk = { id: 6, hp: 1, commands: [15], skills: [[4, 100]] as [number, number][] };
  const both = parts([310, 100], [258, 9000]);
  expect(advice(both[0]!, [monk], bag, bosses, both).kind).toBe("none");
  expect(advice(both[0]!, [monk], bag, bosses, [both[0]!]).kind).toBe("attack");
});

test("never offers a spell that hits the party too", () => {
  const quake: Tables = {
    ...tables,
    skills: new Map([[5, { name: "Tremor", element: 1, power: 111, mp: 1, kind: "magic", hits: "everyone" }], ...tables.skills]),
  };
  const who: Member = {
    ...mage,
    skills: [
      [5, 100],
      [1, 100],
    ],
  };
  expect(bestAttack(enemy(10), [who], bag, quake)?.what).toBe("Spark");
  expect(bestAttack(enemy(10), [{ ...who, skills: [[5, 100]] }], bag, quake)).toBeUndefined();
});

test("Dualcast casts the same spells as Magic", () => expect(bestAttack(enemy(10), [{ ...mage, commands: [31] }], bag, tables)?.what).toBe("Blaze"));
