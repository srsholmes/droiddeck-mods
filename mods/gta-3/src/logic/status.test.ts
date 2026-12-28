import { expect, test } from "vitest";
import { carPercent, clock, held, left, money } from "./status.ts";

test("a car is empty when it starts to burn", () => {
  expect([1000, 625, 250, 100, 1400].map(carPercent)).toEqual([100, 50, 0, 0, 100]);
});
test("the weapon in the hand", () => {
  const uzi = { slot: 3, type: 3, clip: 27, total: 210 };
  expect(held({ slot: 3, weapons: [uzi] })).toEqual({ name: "Uzi", file: "uzi", ammo: "27 | 183" });
  expect(held({ slot: 4, weapons: [{ slot: 4, type: 4, clip: 1, total: 40 }] })?.ammo).toBe("40");
  expect(held({ slot: 0, weapons: [{ slot: 0, type: 0, clip: 0, total: 0 }] })).toEqual({ name: "Fists", file: "fist" });
  expect(held({ slot: 5, weapons: [uzi] })).toBeUndefined();
  expect(held({ slot: 3, weapons: [{ slot: 3, type: 44, clip: 1, total: 1 }] })).toBeUndefined();
  expect(held({ weapons: [uzi] })).toBeUndefined();
});
test("money and time", () => {
  expect([money(48250), money(-20)]).toEqual(["$48,250", "-$20"]);
  expect(clock({ h: 2, m: 5 })).toBe("02:05");
});
test("left: the game's count first, then what lies in the world", () => {
  const g = { kind: "rampages", total: 20, items: [] };
  expect(left({ ...g, found: 6, left: 40 })).toBe(14);
  expect(left({ ...g, left: 9 })).toBe(9);
  expect(left(g)).toBeUndefined();
});
