import { expect, test } from "vitest";
import { SPRITES } from "../art/sprites.ts";
import { follow, mayTell, pickTarget, turnPicture, weakTo, whenIs, whoCanHit, type Battle, type Enemy, type Party } from "./battle.ts";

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

test("the weakness may be told always, or after Scan or with Sensor", () => {
  expect(mayTell(battle(), enemy(0), "always")).toBe(true);
  expect(mayTell(battle(), enemy(0), "scan")).toBe(false);
  expect(mayTell(battle(), enemy(0, { scanned: true }), "scan")).toBe(true);
  expect(mayTell(battle({ sensor: true }), enemy(0), "scan")).toBe(true);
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
  expect(whoCanHit(battle({ party: [fighter(0, 3), fighter(5)] }), weak, party)).toMatchObject({ slot: 5, spell: "Thundara", mp: 8, when: "next" });
  expect(whoCanHit(battle({ party: [fighter(5, 7)] }), weak, party)).toMatchObject({ slot: 5, spell: "Thunder" });
  expect(whoCanHit(battle({ party: [fighter(0, 9, ["silence"]), fighter(5, 9, ["sleep"])] }), weak, party)).toEqual({ kind: "nobody" });
});

test("then the bench, but not for an aeon, and not someone who is down or out of MP", () => {
  const weak = enemy(0, { weak: ["thunder"] });
  const at = (more: Partial<Party["members"][number]>) => ({ primers: 0, members: [member(0, []), member(6, [THUNDARA], more)] });
  const fight = battle({ party: [fighter(0)] });
  expect(whoCanHit(fight, weak, at({}))).toMatchObject({ kind: "bench", name: "P6", spell: "Thundara" });
  expect(whoCanHit(fight, weak, at({ hp: 0 }))).toEqual({ kind: "nobody" });
  expect(whoCanHit(fight, weak, at({ mp: 2 }))).toEqual({ kind: "nobody" });
  expect(whoCanHit(battle({ party: [fighter(9)] }), weak, at({}))).toEqual({ kind: "nobody" });
});

test("nothing is said without a weakness or without knowing the party", () => {
  expect(whoCanHit(battle(), enemy(0), { primers: 0, members: [] })).toBeUndefined();
  expect(whoCanHit(battle(), enemy(0, { weak: ["fire"] }), undefined)).toBeUndefined();
});

test("turn pictures: every character and aeon has one on the sheets, a fiend only its own painted one", () => {
  const sheets = Object.values(SPRITES).flatMap((sheet) => Object.keys(sheet));
  for (let slot = 0; slot < 18; slot++) expect(sheets).toContain(turnPicture(p(slot), undefined));
  expect(turnPicture(e(0), 8)).toBe("fiend:9"); // Imp
  expect(turnPicture(e(0), 9999)).toBeUndefined();
  expect(turnPicture(e(0), undefined)).toBeUndefined();
});

test("a fight whose enemies are all down is over, not starting; the next one starts anew", () => {
  const steps = (...all: Parameters<typeof follow>[1][]) => all.reduce(follow, { live: false, met: false }).met;
  const [none, up, fallen] = [battle({ enemies: [] }), battle(), battle({ enemies: [enemy(0, { hp: 0 }), enemy(1, { status: ["ko"] })] })];
  expect(steps(none)).toBe(false);
  expect(steps(none, up, fallen)).toBe(true);
  expect(steps(fallen)).toBe(true); // the page was opened late
  expect(steps(up, none)).toBe(true); // the game may take them off its list
  expect(steps(up, fallen, { active: false })).toBe(true); // the last picture stays up for a moment
  expect(steps(up, fallen, { active: false }, none)).toBe(false);
});
