import { expect, test } from "vitest";
import type { Unit } from "../protocol.ts";
import { coming, gain, standing } from "./turns.ts";
import { unit } from "./unit.fake.ts";

const turns = (units: Unit[], acting?: number, count = 6) =>
  coming(units, acting, count).map((c) => `${c.kind === "spell" ? "spell " : ""}${c.slot}@${c.ticks}`);

test("the fuller clock acts first, the lower place when equal, and nobody waits for the next tick", () => {
  // 90+10 = 100 and 95+10 = 105 in the same tick
  expect(turns([unit({ slot: 0, ct: 90, speed: 10 }), unit({ slot: 1, ct: 95, speed: 10 }), unit({ slot: 2, ct: 90, speed: 10 })], undefined, 3)).toEqual([
    "1@1",
    "0@1",
    "2@1",
  ]);
});

test("whoever is acting comes first and keeps what its clock shows now", () => {
  // slot 0 has 20 left and needs 8 ticks of 10; slot 1 needs 5
  expect(turns([unit({ slot: 0, ct: 20, speed: 10 }), unit({ slot: 1, ct: 50, speed: 10 })], 0, 3)).toEqual(["0@0", "1@5", "0@8"]);
});

test("a spell lands before the clocks move in its tick, and only once", () => {
  const caster = unit({ slot: 3, ct: 0, speed: 1, casting: { ticks: 2 } });
  expect(turns([caster, unit({ slot: 0, ct: 80, speed: 10 })], undefined, 3)).toEqual(["spell 3@2", "0@2", "0@12"]);
});

test("haste adds half, slow takes half, stop and the fallen have no turns", () => {
  expect([gain(unit({ speed: 9, status: ["haste"] })), gain(unit({ speed: 9, status: ["slow"] })), gain(unit({ speed: 9 }))]).toEqual([13, 4, 9]);
  expect(
    turns(
      [unit({ slot: 0, speed: 10, status: ["stop"], ct: 99 }), unit({ slot: 1, hp: 0, status: ["ko"], ct: 99 }), unit({ slot: 2, speed: 50 })],
      undefined,
      2,
    ),
  ).toEqual(["2@2", "2@4"]);
});

test("the clock of a sleeping unit stands still too", () => {
  expect(turns([unit({ slot: 0, speed: 10, ct: 90, status: ["sleep"] }), unit({ slot: 1, speed: 10 })], undefined, 2)).toEqual(["1@10", "1@20"]);
});

test("a unit the game marked goes before a fuller clock, once", () => {
  expect(turns([unit({ slot: 0, ct: 120, speed: 10 }), unit({ slot: 5, ct: 10, speed: 10, next: true })], undefined, 3)).toEqual(["5@0", "0@0", "0@8"]);
});

test("nobody left to act is an empty line, not an endless one", () => {
  expect(turns([unit({ speed: 0 })])).toEqual([]);
  expect(standing(unit({ status: ["stone"] }))).toBe(false);
});
