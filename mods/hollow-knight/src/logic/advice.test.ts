import { expect, test } from "vitest";
import type { Charms, Finds, Knight } from "../protocol.ts";
import * as rules from "./advice.ts";

const advice = (k?: Knight, f?: Finds, c?: Charms) => rules.advice(k, f, c);
const wearing = (charms: Charms, id: number) => rules.wearing(charms, id, true);
const knight: Knight = { health: 5, maxHealth: 5, blue: 0, soul: 0, soulMax: 99, reserve: 0, reserveMax: 0, geo: 300, resting: false };
const finds: Finds = {
  percent: 0,
  groups: [],
  grubs: [],
  shards: [],
  vessels: [],
  visited: [],
  shardPieces: 0,
  vesselPieces: 0,
  grubGifts: 0,
  ore: 0,
  nail: 0,
  nailsmith: false,
  grubfather: false,
};
const charm = (id: number, cost: number, broken = false) => ({ id, cost, name: `c${id}`, text: "", pic: "", broken });
const charms: Charms = { slots: 3, used: 2, over: false, equipped: [1], owned: [charm(1, 2), charm(2, 1), charm(3, 3), charm(4, 1, true)] };

test("nothing known, nothing said", () => {
  expect(advice(undefined, finds, charms)).toBeUndefined();
  expect(advice(knight, undefined, undefined)).toBeUndefined();
  expect(advice(knight, finds, charms)).toBeUndefined();
});

test("a free notch is only mentioned at a bench, and only when something fits", () => {
  expect(advice({ ...knight, resting: true }, finds, charms)).toBe("1 notch free. Another charm fits.");
  expect(advice({ ...knight, resting: true }, finds, { ...charms, owned: [charm(1, 2), charm(3, 3)] })).toBeUndefined();
});

test("the nail upgrade needs the smith, the Geo and the ore", () => {
  const met = { ...finds, nailsmith: true };
  expect(advice(knight, met, undefined)).toContain("nail upgrade");
  expect(advice({ ...knight, geo: 249 }, met, undefined)).toBeUndefined();
  expect(advice({ ...knight, geo: 900 }, { ...met, nail: 1 }, undefined)).toBeUndefined();
  expect(advice({ ...knight, geo: 900 }, { ...met, nail: 1, ore: 1 }, undefined)).toContain("nail upgrade");
  expect(advice({ ...knight, geo: 9000 }, { ...met, nail: 4, ore: 9 }, undefined)).toBeUndefined();
});

test("rewards and pieces", () => {
  expect(advice(knight, { ...finds, grubGifts: 2 }, undefined)).toBeUndefined();
  expect(advice(knight, { ...finds, grubGifts: 2, grubfather: true }, undefined)).toBe("The Grubfather has 2 rewards for you.");
  expect(advice(knight, { ...finds, shardPieces: 3 }, undefined)).toContain("mask shard");
  expect(advice(knight, { ...finds, vesselPieces: 2 }, undefined)).toContain("vessel fragment");
});

test("what a charm needs", () => {
  expect(wearing(charms, 1)).toBe("You are wearing it.");
  expect(wearing(charms, 2)).toBe("Fits now.");
  expect(wearing(charms, 3)).toBe("Would overcharm you: double damage.");
  expect(wearing(charms, 4)).toContain("Broken");
  expect(wearing({ ...charms, used: 3 }, 2)).toBe("Take off 1 notch first.");
  expect(wearing({ ...charms, used: 5, over: true }, 2)).toBe("Take off 3 notches first.");
  expect(wearing(charms, 99)).toBe("");
});

test("a White Fragment is never offered for wearing", () => {
  const owned = [charm(1, 2), { ...charm(36, 1), half: true }];
  expect(wearing({ ...charms, owned }, 36)).toBe("Only half a charm. It cannot be worn.");
  expect(advice({ ...knight, resting: true }, finds, { ...charms, owned })).toBeUndefined();
});

test("without hints a charm that does not fit only says how many notches it needs", () => {
  expect(rules.wearing(charms, 2, false)).toBe("Fits now.");
  expect(rules.wearing(charms, 3, false)).toBe("Needs 2 more notches.");
  expect(rules.wearing({ ...charms, used: 3 }, 2, false)).toBe("Needs 1 more notch.");
});
