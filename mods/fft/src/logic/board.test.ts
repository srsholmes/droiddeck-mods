import { expect, test } from "vitest";
import { board, held } from "./board.ts";
import { unit } from "./unit.fake.ts";

const units = [
  unit({ slot: 17, side: "ally" }),
  unit({ slot: 3, hp: 5 }),
  unit({ slot: 16, side: "ally", hp: 0, status: ["ko"] }),
  unit({ slot: 0, hp: 90 }),
  unit({ slot: 1, hp: 0, status: ["crystal"] }),
];

test("both sides in the game's own order, whatever their health; crystals are gone, the fallen stay", () => {
  const { yours, enemies } = board({ units });
  expect(yours.map((u) => u.slot)).toEqual([16, 17]);
  expect(enemies.map((u) => u.slot)).toEqual([0, 3]);
});
test("nobody is picked until someone is tapped, and a place used again is someone else", () => {
  expect(held({ units }, undefined)).toBeUndefined();
  expect(held({ units }, { slot: 3, who: 0x80 })?.hp).toBe(5);
  expect(held({ units }, { slot: 3, who: 0x81 })).toBeUndefined();
  expect(held({ units }, { slot: 1, who: 0x80 })).toBeUndefined();
});
