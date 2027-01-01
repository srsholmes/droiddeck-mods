import { expect, test } from "vitest";
import type { Tech } from "../art/tables.ts";
import { BIG, LAST, ONE_AT_A_TIME, PARTS } from "../data/tips.ts";
import { advise, canCharm, effect, follow, headline, label, nothingSeen, read, target, warnings, type Battle, type Foe } from "./advice.ts";

const foe = (elements: Foe["elements"], more: Partial<Foe> = {}): Foe => ({ slot: 0, id: 12, hp: 100, maxHp: 100, shown: false, elements, ...more });
const tech = (id: number, by: [hero: number, mp: number, needs: number][], elements: number, power: number, reach: Tech["reach"] = "one"): Tech => ({
  id,
  name: `t${id}`,
  magic: elements > 0,
  by: by.map(([hero, mp, needs]) => ({ hero, mp, needs })),
  elements,
  power,
  reach,
});
const [LIGHT, , WATER, FIRE] = [1, 2, 4, 8];
const slash = tech(1, [[0, 1, 1]], 0, 12);
const fire = tech(19, [[2, 2, 3]], FIRE!, 11);
const fire2 = tech(22, [[2, 8, 6]], FIRE!, 14, "all");
const ice = tech(11, [[1, 2, 3]], WATER!, 11);
const joint = tech(60, [[0, 2, 3], [2, 2, 3]], FIRE!, 24); // prettier-ignore
const cure = tech(12, [[1, 2, 4]], 0, 9, "friends");
const all = [slash, fire, fire2, ice, joint, cure];
const friends = [0, 1, 2].map((id) => ({ id, hp: 100, maxHp: 100, mp: 20, maxMp: 20 }));
const known = new Map([[0, 4], [1, 4], [2, 6]]); // prettier-ignore
const best = (f: Foe, foes = [f], who = friends, k = known) => {
  const { alone, together, nobody } = advise(all, f, foes, who, k);
  return [alone?.id, together?.id, nobody];
};

test("the bytes of an element", () => {
  expect([0, 1, 3, 4, 5, 0x40, 0x7f, 0x80, 0x8f].map(effect)).toEqual([
    "nothing",
    "weak",
    "weak",
    "normal",
    "resists",
    "resists",
    "resists",
    "absorbs",
    "absorbs",
  ]);
});

test("the weakest spot is named first, and dangers after it", () => {
  const r = read(foe([3, 0x84, 0, 1]));
  expect(headline(r)).toEqual({ small: "Weak to", big: "Fire and Lightning", element: 3 });
  expect(warnings(r)).toEqual(["Shadow heals it", "Water does nothing"]);
});
test("without a weakness it says what is left to use", () => {
  expect(headline(read(foe([4, 0x8f, 0x8f, 4]))).big).toBe("Lightning or Fire");
  expect(headline(read(foe([4, 4, 4, 4])))).toEqual({ small: "It has", big: "no weakness" });
  expect(headline(read(foe([0x84, 0x84, 0x84, 0x84]))).big).toBe("heals it");
  expect(headline(read(foe([0, 0, 0, 0]))).big).toBe("does nothing");
  expect(warnings(read(foe([8, 8, 8, 8])))).toEqual(["Resists all magic"]);
  expect(warnings(read(foe([0x84, 0x84, 4, 0x84])))).toEqual(["Lightning, Shadow and Fire heal it"]);
});

test("the strongest tech that uses the weakness, and a stronger one together", () => {
  expect(best(foe([4, 4, 4, 2]))).toEqual([22, 60, undefined]);
});
test("when only some elements still hurt, the advice uses the ones the page names", () => {
  const blow = tech(7, [[0, 12, 4]], 0, 40);
  const upper = foe([0x8f, 4, 4, 0x8f], { id: 180 });
  const lower = foe([4, 0x8f, 0x8f, 4], { slot: 1, id: 179 });
  const alone = (techs: Tech[], f: Foe) => advise(techs, f, [upper, lower], friends, known).alone?.id;
  expect(headline(read(upper)).big).toBe("Shadow or Water");
  expect([alone([blow, ice, fire], upper), alone([blow, ice, fire], lower)]).toEqual([11, 19]);
  // nobody has one: the strongest blow, and no "nobody can", as it is no weakness
  expect(advise([blow, fire], upper, [upper, lower], friends, known)).toEqual({ alone: blow });
  // four normal elements name none
  expect(alone([blow, ice], foe([4, 4, 4, 4]))).toBe(7);
});
test("never a tech for all when it heals another enemy", () => {
  const weak = foe([4, 4, 4, 2]);
  expect(best(weak, [weak, foe([4, 4, 4, 0x84], { slot: 1 })])).toEqual([19, 60, undefined]);
});
test("only what is learned, can be paid for, and by who still stands", () => {
  const f = foe([4, 4, 4, 2]);
  const change = (id: number, more: object) => friends.map((x) => (x.id === id ? { ...x, ...more } : x));
  expect(best(f, [f], change(2, { mp: 3 }))).toEqual([19, 60, undefined]);
  expect(best(f, [f], change(2, { hp: 0 }))).toEqual([1, undefined, true]);
  expect(best(f, [f], friends, new Map([[0, 1], [2, 3]]))).toEqual([19, undefined, undefined]); // prettier-ignore
});
test("an element that heals or does nothing is never advised", () => {
  expect(best(foe([0x84, 0x84, 0x84, 0x84]))).toEqual([1, undefined, undefined]);
  expect(advise([fire, ice], foe([4, 4, 0x84, 0]), [], friends, known)).toEqual({});
  expect(LIGHT).toBe(1);
});

test("a big one first, then the most health; a tap wins while that enemy stands", () => {
  const [small, many, boss] = [
    foe([4, 4, 4, 4], { slot: 0, hp: 10 }),
    foe([4, 4, 4, 4], { slot: 1, hp: 900 }),
    foe([4, 4, 4, 4], { slot: 2, id: 169, hp: 50 }),
  ];
  expect(target([small, many])).toBe(many);
  expect(target([small, many, boss])).toBe(boss);
  expect(target([small, many, boss], 0)).toBe(small);
  expect(target([many, boss], 0)).toBe(boss);
  expect(target([])).toBeUndefined();
});
/** Every boss with parts: the parts as they stand in the fight, with the HP of the game's monster table, and the one to hit. */
const N = [4, 4, 4, 4] as const;
const no = [0, 0, 0, 0] as const;
const FIGHTS: [name: string, parts: [id: number, hp: number, elements?: readonly number[]][], first: number, several: boolean][] = [
  ["Dragon Tank", [[147, 266], [148, 208], [173, 600]], 173, true],
  ["Guardian", [[212, 1200], [207, 200], [207, 200]], 207, true],
  ["Zombor", [[179, 800, [4, 0x8f, 0x8f, 4]], [180, 960, [0x8f, 4, 4, 0x8f]]], 180, false],
  ["Ozzie", [[167, 1000, [8, 8, 8, 8]], [241, 10000]], 241, true],
  ["Azala", [[154, 2700], [188, 10500]], 154, true],
  ["Giga Gaia", [[209, 9500], [210, 2000], [211, 2000]], 210, true],
  ["Melphyx", [[58, 1000, [0x84, 0x84, 0, 0x84]], [181, 4800, no], [182, 5000, no]], 182, true],
  ["Mother Brain", [[190, 5000], [183, 1], [183, 1], [183, 1]], 190, false],
  ["Son of the Sun", [[246, 12000, no], [247, 30000, [0x84, 0x84, 0x84, 0x84]], [247, 30000, [0x84, 0x84, 0x84, 0x84]]], 247, false],
  ["Lavos Spawn", [[215, 10000, no], [216, 4000]], 216, false],
  ["Elder Lavos Spawn", [[110, 10000], [111, 13500, no]], 110, false],
  ["Queen Zeal", [[176, 20000], [177, 28000, [0x40, 0x40, 0x40, 0x40]], [178, 28000, [0x40, 0x40, 0x40, 0x40]]], 176, false],
]; // prettier-ignore
test.each(FIGHTS)("%s: the part its tip says to hit, and nothing that hits several where that is wrong", (_, parts, first, several) => {
  const foes = parts.map(([id, hp, elements = N], slot) => foe([...elements] as Foe["elements"], { slot, id, hp, maxHp: hp }));
  const blow = tech(2, [[0, 1, 1]], 0, 40, "area");
  const kinds = (f: Foe) => Object.values(advise([slash, blow], f, foes, friends, known)).map((t) => (t as Tech).id);
  const f = target(foes)!;
  expect([f.id, kinds(f)]).toEqual([first, [several ? 2 : 1]]);
  // nearly beaten it is still the one, also when another part has more health now
  const hurt = foes.map((x) => (x.id === first ? { ...x, hp: 1 } : x));
  if (foes.some((x) => LAST.has(x.id))) expect(LAST.has(target(hurt)!.id)).toBe(false);
  // a tap on another part still shows it
  for (const x of foes) expect(target(foes, x.slot)).toBe(x);
  // alone, a part is like any other enemy
  expect(target([foes[1]!])).toBe(foes[1]);
  expect(advise([slash, blow], f, [f], friends, known).alone?.id).toBe(2);
});
test("every part with an order has a tip that says so, and parts with one name are told apart", () => {
  for (const id of [...LAST, ...ONE_AT_A_TIME]) expect(BIG.has(id)).toBe(true);
  const pairs = [[53, 54], [55, 56], [58, 181, 182], [110, 111], [179, 180], [184, 185], [215, 216]]; // prettier-ignore
  for (const ids of pairs) expect(new Set(ids.map((id) => PARTS[id]).filter(Boolean)).size).toBe(ids.length);
});
test("what can be charmed is told only when Ayla stands and has learned Charm", () => {
  const ayla = { id: 5, hp: 90, maxHp: 100, mp: 20, maxMp: 20 };
  const can = (hp: number, techs?: number) => canCharm([...friends, { ...ayla, hp }], new Map(techs === undefined ? [] : [[5, techs]]));
  expect([can(90, 5), can(90, 4), can(90), can(0, 5), canCharm(friends, new Map([[5, 8]]))]).toEqual([true, false, false, false, false]);
});
test("two of a kind get letters; without the game's texts a number", () => {
  const foes = [foe([4, 4, 4, 4]), foe([4, 4, 4, 4], { slot: 1 }), foe([4, 4, 4, 4], { slot: 2, id: 0 })];
  expect(foes.map((f) => label(f, foes, ["Nu", ...Array(11).fill(""), "Imp"]))).toEqual([
    { name: "Imp", letter: "A" },
    { name: "Imp", letter: "B" },
    { name: "Nu" },
  ]);
  expect(label(foes[2]!, foes)).toEqual({ name: "Enemy 3" });
});

test("a letter stays with its enemy when another falls; only an empty field means beaten", () => {
  const fight = (...slots: number[]): Battle => ({ active: true, foes: slots.map((slot) => foe([4, 4, 4, 4], { slot })), friends: [] });
  const over: Battle = { active: false, foes: [], friends: [] };
  const all = (...battles: Battle[]) => battles.reduce((s, b, i) => follow(s, battles[i - 1], b), nothingSeen);
  const { met, beaten } = all(fight(0, 1), fight(1));
  expect([label(foe([4, 4, 4, 4], { slot: 1 }), met).letter, beaten]).toEqual(["B", false]);
  expect(all(fight(0, 1), fight(1), over).beaten).toBe(false); // ran away
  expect(all(fight(0, 1), fight(), over).beaten).toBe(true);
  expect(all(fight()).beaten).toBe(false); // not filled in yet
  expect(all(fight(0, 1), over, fight(3)).met).toEqual([{ slot: 3, id: 12 }]);
});
