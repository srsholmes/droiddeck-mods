import { expect, test } from "vitest";
import type { Boosters } from "../protocol.ts";
import { isBoosted, withSensor } from "./boost.ts";

const usual: Boosters = { speed: 1, fights: "normal", deal: "usual", on: [] };

test("as usual, or not known: nothing is on", () => {
  for (const b of [undefined, usual, { deal: "usual", on: [] } satisfies Boosters]) expect(isBoosted(b)).toBe(false);
});

test("any one of them counts", () => {
  const some: Partial<Boosters>[] = [{ speed: 2 }, { fights: "none" }, { fights: "often" }, { deal: "1" }, { on: ["albhed"] }];
  for (const one of some) expect(isBoosted({ ...usual, ...one })).toBe(true);
});

test("with the Sensor booster every weapon has Sensor; the battle stays the same otherwise", () => {
  const fight = { sensor: false };
  expect(withSensor(fight, { ...usual, on: ["sensor"] })).toEqual({ sensor: true });
  for (const b of [undefined, usual]) expect(withSensor(fight, b)).toBe(fight);
});
