import { expect, test } from "vitest";
import { foes, measure } from "./advice.ts";
import { unit } from "./unit.fake.ts";

const me = unit({ slot: 16, side: "ally", yours: true, sign: 0 });
const fight = (acting?: number) => ({
  active: true as const,
  acting,
  units: [
    me,
    unit({ slot: 0, sign: 1, hp: 20 }),
    unit({ slot: 1, sign: 4, hp: 90 }),
    unit({ slot: 2, sign: 8, hp: 40 }),
    unit({ slot: 3, sign: 6, hp: 0, status: ["ko"] }),
    unit({ slot: 4, sign: 3, hp: 5 }),
  ],
});

test("best match first, then the lowest health; the fallen are gone", () => {
  expect(foes(fight(16)).map((f) => [f.unit.slot, f.match])).toEqual([
    [2, "good"],
    [1, "good"],
    [0, "even"],
    [4, "bad"],
  ]);
});
test("on an enemy's turn the enemies are compared with the next of yours to act", () => {
  expect(measure(fight(0))?.slot).toBe(16);
});
test("nobody of yours is left to act: health alone", () => {
  const alone = { ...fight(0), units: fight(0).units.map((u) => ({ ...u, yours: false })) };
  expect(measure(alone)).toBeUndefined();
  expect(foes(alone).map((f) => [f.unit.slot, f.match])).toEqual([4, 0, 2, 1].map((s) => [s, undefined]));
});
