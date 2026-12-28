import { expect, test } from "vitest";
import { bestFirst, lootLeft, odds, stealLands } from "./steal.ts";

const zidane = { level: 14, spirit: 23, thief: { bandit: false, masterThief: false } };
const beatrix = [
  { rate: 256, name: "Phoenix Down", price: 150 },
  { rate: 64, name: "Chain Plate", price: 810 },
  { rate: 16 },
  { rate: 1, name: "Mythril Sword", price: 1300 },
];

/** The script itself, run for every pair of rolls. */
function counted(hit: number, evade: number) {
  let ok = 0;
  for (let a = 0; a < hit; a++) for (let b = 0; b < evade; b++) if (a >= b) ok++;
  return ok / (hit * evade);
}

test("the first roll matches the script's", () => {
  expect(stealLands(zidane, 14)).toBeCloseTo(counted(37, 14), 10);
  expect(stealLands({ ...zidane, level: 1, spirit: 5 }, 60)).toBeCloseTo(counted(6, 60), 10);
  expect(stealLands({ ...zidane, thief: { bandit: true, masterThief: false } }, 99)).toBe(1);
});

test("slots are tried from the rarest, and an empty slot still uses its roll", () => {
  const [sword, plate, down] = lootLeft(beatrix, zidane);
  expect(sword!.chance).toBeCloseTo(1 / 256);
  expect(plate!.chance).toBeCloseTo((255 / 256) * (240 / 256) * (64 / 256));
  expect(down!.chance).toBeCloseTo((255 / 256) * (240 / 256) * (192 / 256));
  expect([sword, plate].map((l) => odds(l!.chance))).toEqual(["1 in 256", "1 in 4"]);
});

test("odds in plain words", () => {
  expect([0.97, 0.8, 0.51, 0.5, 0.2, 0].map(odds)).toEqual(["Every time", "8 in 10", "1 in 2", "1 in 2", "1 in 5", "Not now"]);
});

test("Master Thief skips empty slots and lifts low rates to 32", () => {
  const [sword, plate] = lootLeft(beatrix, { ...zidane, thief: { bandit: false, masterThief: true } });
  expect(sword!.chance).toBe(1 / 8);
  expect(plate!.chance).toBe((7 / 8) * (1 / 4));
});

test("with Memoria's cheat the rarest item left always comes first", () => {
  expect(lootLeft(beatrix, zidane, 1).map((l) => l.chance)).toEqual([1, 0, 0]);
});

test("the best steal weighs value against odds", () => {
  expect(bestFirst(lootLeft(beatrix, zidane)).map((l) => l.name)).toEqual(["Chain Plate", "Phoenix Down", "Mythril Sword"]);
  expect(lootLeft([{ rate: 256 }, { rate: 64 }, { rate: 16 }, { rate: 1 }], zidane)).toEqual([]);
});
