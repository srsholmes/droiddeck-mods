import { expect, test } from "vitest";
import { chosen, pickOf } from "./pick.ts";
import { unit } from "./unit.fake.ts";

const units = [
  unit({ slot: 16, side: "ally", yours: true }),
  unit({ slot: 17, side: "ally", yours: true, sign: 3 }),
  unit({ slot: 0, hp: 10 }),
  unit({ slot: 1, hp: 90 }),
];
const fight = { active: true as const, acting: 16, units };

test("a tap holds for this turn only, and only while the unit stands", () => {
  const pick = pickOf(fight, units[3]!);
  expect(chosen(fight, undefined)?.slot).toBe(0);
  expect(chosen(fight, pick)?.slot).toBe(1);
  expect(chosen({ ...fight, acting: 17 }, pick)?.slot).toBe(0);
  expect(chosen({ ...fight, units: units.map((u) => (u.slot === 1 ? { ...u, hp: 0 } : u)) }, pick)?.slot).toBe(0);
  expect(chosen({ ...fight, units: [] }, pick)).toBeUndefined();
});
