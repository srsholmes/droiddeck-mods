import { expect, test } from "vitest";
import { lands, match } from "./match.ts";
import { unit } from "./unit.fake.ts";

const m = (a: number, b: number, monster = false) => match({ sign: a, gender: "male" }, { sign: b, gender: monster ? "monster" : "female" });

test("Aries against every sign", () => {
  expect(Array.from({ length: 13 }, (_, b) => m(0, b))).toEqual([
    "even",
    "even",
    "even",
    "bad",
    "good",
    "even",
    "best",
    "even",
    "good",
    "bad",
    "even",
    "even",
    "even",
  ]);
});
test("opposite signs: best between people of any sex, bad with a monster", () => {
  expect(match({ sign: 0, gender: "male" }, { sign: 6, gender: "male" })).toBe("best");
  expect(m(0, 6, true)).toBe("bad");
});
test("no sign, no word", () => {
  expect(match({ gender: "male" }, { sign: 3, gender: "male" })).toBeUndefined();
});

const knight = unit({ evade: { body: 10, accessory: 0, right: 0, left: 10, parryRight: 10, parryLeft: 0, parry: false } });
test("the parts multiply: all from the front, no body from the side, accessory only from behind", () => {
  const cloak = { ...knight, evade: { ...knight.evade, accessory: 20 } };
  // .9 body x .9 shield x .8 cloak; .9 x .8; .8
  expect([lands(cloak, "front"), lands(cloak, "side"), lands(cloak, "back")]).toEqual([64, 72, 80]);
});
test("a weapon counts only for who can parry with it", () => {
  expect(lands({ ...knight, evade: { ...knight.evade, parry: true } }, "side")).toBe(81);
  expect(lands(knight, "side")).toBe(90);
});
test("the helpless evade nothing; a sure or unseen attacker always gets through", () => {
  expect(lands({ ...knight, status: ["charging"] }, "front")).toBe(100);
  expect(lands(knight, "front", unit({ sure: true }))).toBe(100);
  expect(lands(knight, "front", unit({ status: ["invisible"] }))).toBe(100);
});
test("a blind attacker and a defending target halve the chance, and what is left is smaller than the shield", () => {
  // base 50: body (50-10)/50 = 80 %, shield 80 % -> 32
  expect(lands(knight, "front", unit({ status: ["blind"] }))).toBe(32);
  const walls = { ...knight, status: ["defending" as const], evade: { ...knight.evade, left: 50 } };
  expect(lands(walls, "front")).toBe(0);
});
