import { expect, test } from "vitest";
import { SPRITES } from "../art/sprites.ts";
import {
  follow,
  isCid,
  letterOf,
  mayTell,
  noFight,
  pickTarget,
  turnPicture,
  turnsLeft,
  weakTo,
  whenIs,
  whoCanHit,
  type Battle,
  type Enemy,
  type Party,
} from "./battle.ts";

const enemy = (slot: number, more: Partial<Enemy> = {}): Enemy => ({
  slot,
  name: `Enemy ${slot}`,
  hp: 100,
  maxHp: 100,
  absorbs: [],
  immune: [],
  resists: [],
  weak: [],
  scanned: false,
  status: [],
  ...more,
});
const fighter = (slot: number, mp = 100, status: Battle["party"][number]["status"] = []) => ({ slot, name: `P${slot}`, hp: 100, maxHp: 100, mp, status });
const member = (slot: number, spells: number[], more: Partial<Party["members"][number]> = {}): Party["members"][number] => ({
  slot,
  name: `P${slot}`,
  front: slot < 3,
  hp: 100,
  maxHp: 100,
  mp: 100,
  maxMp: 100,
  spells,
  ...more,
});
const p = (slot: number) => ({ side: "party" as const, slot });
const e = (slot: number) => ({ side: "enemy" as const, slot });
const battle = (more: Partial<Battle> = {}): Battle => ({
  active: true,
  party: [fighter(0), fighter(5)],
  enemies: [enemy(0), enemy(1)],
  sensor: false,
  preview: false,
  turns: [p(0), p(5), e(1), e(0)],
  ...more,
});

const THUNDER = 67;
const THUNDARA = 71;
const FIRE = 66;

test("the target: the cursor, then a tap, then the next to act, then the biggest; never one that is down", () => {
  expect(pickTarget(battle({ aim: 0 }), 1)?.slot).toBe(0);
  expect(pickTarget(battle(), 0)?.slot).toBe(0);
  expect(pickTarget(battle())?.slot).toBe(1);
  expect(pickTarget(battle({ turns: [], enemies: [enemy(0), enemy(1, { maxHp: 900 })] }))?.slot).toBe(1);
  expect(pickTarget(battle({ enemies: [enemy(0), enemy(1, { hp: 0 })] }), 1)?.slot).toBe(0);
  expect(pickTarget(battle({ enemies: [] }))).toBeUndefined();
});

test("a weakness that is absorbed or nulled is none", () => {
  expect(weakTo(enemy(0, { weak: ["fire", "ice", "holy"], absorbs: ["ice"], immune: ["holy"] }))).toEqual(["fire"]);
});

test("the weakness may be told always, or after Scan, or with Sensor unless the enemy is immune to it", () => {
  expect(mayTell(battle(), enemy(0), "always", false)).toBe(true);
  expect(mayTell(battle(), enemy(0), "scan", true)).toBe(false);
  expect(mayTell(battle(), enemy(0, { scanned: true }), "scan", false)).toBe(true);
  expect(mayTell(battle({ sensor: true }), enemy(0), "scan", true)).toBe(true);
  expect(mayTell(battle({ sensor: true }), enemy(0), "scan", false)).toBe(false);
});

test("turns in words", () => {
  const { turns } = battle();
  expect(whenIs(turns, "party", 0)?.words).toBe("now");
  expect(whenIs(turns, "party", 5)?.words).toBe("next");
  expect(whenIs(turns, "enemy", 0)?.words).toBe("in 3 turns");
  expect(whenIs(turns, "party", 3)).toBeUndefined();
});

test("the soonest one with a spell and the MP for it, with the strongest it can pay", () => {
  const weak = enemy(0, { weak: ["thunder"] });
  const party = { primers: 0, members: [member(0, [THUNDER]), member(5, [FIRE, THUNDER, THUNDARA])] };
  expect(whoCanHit(battle(), weak, party)).toMatchObject({ kind: "can", slot: 0, spell: "Thunder", when: "now" });
  expect(whoCanHit(battle({ party: [fighter(0, 3), fighter(5)] }), weak, party)).toMatchObject({ slot: 5, spell: "Thundara", when: "next" });
  expect(whoCanHit(battle({ party: [fighter(5, 7)] }), weak, party)).toMatchObject({ slot: 5, spell: "Thunder" });
  expect(whoCanHit(battle({ party: [fighter(0, 9, ["silence"]), fighter(5, 9, ["sleep"])] }), weak, party)).toEqual({ kind: "nobody" });
});

test("then the bench, but not for an aeon, and not someone who is down or out of MP", () => {
  const weak = enemy(0, { weak: ["thunder"] });
  const at = (more: Partial<Party["members"][number]>) => ({ primers: 0, members: [member(0, []), member(6, [THUNDARA], more)] });
  const fight = battle({ party: [fighter(0)] });
  expect(whoCanHit(fight, weak, at({}))).toMatchObject({ kind: "bench", name: "P6", spell: "Thundara" });
  expect(whoCanHit(fight, weak, at({ hp: 0 }))).toEqual({ kind: "nobody" });
  expect(whoCanHit(fight, weak, at({ mp: 2 }))).toBeUndefined();
  expect(whoCanHit(battle({ party: [{ ...fighter(9), spells: [FIRE] }] }), weak, at({}))).toEqual({ kind: "nobody" });
});

test("an aeon casts what it knows itself; nobody is not said of someone whose spells are not known", () => {
  const party = { primers: 0, members: [member(0, [])] };
  const ifrit = battle({ party: [{ ...fighter(9, 55), spells: [FIRE] }], turns: [p(9), e(0)] });
  expect(whoCanHit(ifrit, enemy(0, { weak: ["fire"] }), party)).toMatchObject({ kind: "can", slot: 9, spell: "Fire", when: "now" });
  expect(whoCanHit(ifrit, enemy(0, { weak: ["ice"] }), party)).toEqual({ kind: "nobody" });
  expect(whoCanHit(battle({ party: [fighter(9)] }), enemy(0, { weak: ["fire"] }), party)).toBeUndefined();
});

test("short of MP is not nobody: a weapon can make spells cheaper than the table says", () => {
  const weak = enemy(0, { weak: ["fire"] });
  const party = { primers: 0, members: [member(5, [FIRE])] };
  expect(whoCanHit(battle({ party: [fighter(5, 3)] }), weak, party)).toBeUndefined();
  expect(whoCanHit(battle({ party: [fighter(5, 3, ["silence"])] }), weak, party)).toEqual({ kind: "nobody" });
  expect(whoCanHit(battle({ party: [fighter(5)] }), weak, party)).not.toHaveProperty("mp");
});

test("nothing is said without a weakness or without knowing the party", () => {
  expect(whoCanHit(battle(), enemy(0), { primers: 0, members: [] })).toBeUndefined();
  expect(whoCanHit(battle(), enemy(0, { weak: ["fire"] }), undefined)).toBeUndefined();
});

test("turn pictures: every character and aeon has one on the sheets, a fiend only its own painted one", () => {
  const sheets = Object.values(SPRITES).flatMap((sheet) => Object.keys(sheet));
  for (let slot = 0; slot < 18; slot++) expect(sheets).toContain(turnPicture(p(slot), "Name", undefined));
  expect(turnPicture(e(0), "Imp", 8)).toBe("fiend:9");
  expect(turnPicture(e(0), "Piranha", 9999)).toBeUndefined();
  expect(turnPicture(e(0), undefined, undefined)).toBeUndefined();
});

test("Rikku stays masked for as long as the game hides her name", () => {
  expect(turnPicture(p(6), "????", undefined)).toBe("turn:masked");
  expect(turnPicture(p(6), "Rikku", undefined)).toBe("turn:6");
  expect(Object.keys(SPRITES.battle!)).toContain("turn:masked");
});

/** Each message with the scene it comes in: the fight's own, or the field once it is over. */
const steps = (...all: Parameters<typeof follow>[1][]) => all.reduce((was, b) => follow(was, b, b?.active ? "battle" : "field"), noFight);
const slots = (fight: typeof noFight) => fight.met.map((m) => m.slot);
const [none, both, fallen] = [battle({ enemies: [] }), battle(), battle({ enemies: [enemy(0, { hp: 0 }), enemy(1, { status: ["ko"] })] })];
const over = { active: false } as const;

test("a fight whose enemies are all down is over, not starting; the next one starts anew", () => {
  expect(slots(steps(none))).toEqual([]);
  expect(slots(steps(none, both, fallen))).toEqual([0, 1]);
  expect(slots(steps(fallen))).toEqual([0, 1]); // the page was opened late
  expect(slots(steps(both, none))).toEqual([0, 1]); // the game may take them off its list
  expect(slots(steps(both, fallen, over))).toEqual([0, 1]); // the last picture stays up for a moment
  expect(slots(steps(both, fallen, over, none))).toEqual([]);
});

test("no turns for the fallen, whether the game still has them or not; one still to come keeps its turn", () => {
  const { turns } = both;
  expect(turnsLeft(both, steps(both))).toEqual(turns);
  const one = battle({ enemies: [enemy(0, { hp: 0 }), enemy(1)] });
  expect(turnsLeft(one, steps(both, one))).toEqual([p(0), p(5), e(1)]);
  const gone = battle({ enemies: [enemy(1)] });
  expect(turnsLeft(gone, steps(both, gone))).toEqual([p(0), p(5), e(1)]);
  expect(turnsLeft(none, steps(both, none))).toEqual([p(0), p(5)]);
  expect(turnsLeft(fallen, steps(both, fallen))).toEqual([p(0), p(5)]);
  expect(turnsLeft(none, steps(none))).toEqual(turns); // the fight is only starting
});

test("the list the game has not made yet is none: the first of the party is not twelve times in a row", () => {
  const zeros = battle({ enemies: [enemy(0)], turns: Array.from({ length: 12 }, () => p(0)) });
  expect(turnsLeft(zeros, steps(zeros))).toEqual([]);
  const made = battle({ enemies: [enemy(0)], turns: [...zeros.turns.slice(1), e(0)] });
  expect(turnsLeft(made, steps(made))).toHaveLength(12);
});

test("letters by the enemy's place, kept when the other falls; none for a lone enemy", () => {
  expect([0, 1].map((slot) => letterOf(slot, steps(both)))).toEqual(["A", "B"]);
  expect(letterOf(1, steps(both, battle({ enemies: [enemy(1)] })))).toBe("B");
  expect(letterOf(0, steps(battle({ enemies: [enemy(0)] })))).toBeUndefined();
  expect(letterOf(0, steps(both, over, battle({ enemies: [enemy(0)] })))).toBeUndefined(); // another fight
});

test("a boss is counted apart, as in the game: its first helper is A", () => {
  const boss = enemy(0, { group: 1, letter: 0 });
  const helpers = [0, 1, 2, 3].map((letter) => enemy(letter + 1, { group: 0, letter }));
  const all = steps(battle({ enemies: [boss, ...helpers] }));
  expect([0, 1, 2, 3, 4].map((slot) => letterOf(slot, all))).toEqual([undefined, "A", "B", "C", "D"]);
  const two = steps(battle({ enemies: [boss, enemy(1, { group: 1, letter: 1 }), enemy(2, { group: 3, letter: 0 })] }));
  expect([0, 1, 2].map((slot) => letterOf(slot, two))).toEqual(["A", "B", undefined]);
});

test("Cid at the airship's wheel is no target, also when he acts next", () => {
  const cid = enemy(1, { name: "Cid", maxHp: 410, group: 3, letter: 0 });
  const fight = battle({ enemies: [enemy(0, { group: 1, letter: 0 }), cid], turns: [e(1), e(0)] });
  expect(isCid(cid)).toBe(true);
  expect(pickTarget(fight)?.slot).toBe(0);
  expect(pickTarget(fight, 1)?.slot).toBe(0);
  expect(Object.keys(SPRITES.battle!)).toContain("turn:cid");
});

test("a fight not known for a while is the same one while the scene stays, unless others stand in their places", () => {
  const gone = battle({ enemies: [enemy(1)] });
  const back = follow(follow(steps(both), over, "battle"), gone, "battle");
  expect(slots(back)).toEqual([0, 1]);
  expect(letterOf(1, back)).toBe("B");
  expect(turnsLeft(gone, back)).toEqual([p(0), p(5), e(1)]);
  const another = battle({ enemies: [enemy(0, { name: "Bomb", maxHp: 900 })] });
  expect(slots(follow(follow(steps(both), over, "battle"), another, "battle"))).toEqual([0]);
  expect(slots(follow(follow(follow(steps(both), over, "battle"), over, "field"), gone, "battle"))).toEqual([1]);
});
