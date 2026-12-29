import { expect, test } from "vitest";
import { carPercent, held } from "./status.ts";

test("a car is empty when it starts to burn", () => {
  expect([1000, 625, 250, 100, 1400].map(carPercent)).toEqual([100, 50, 0, 0, 100]);
});
test("the flamethrower's fuel is told in tenths, as in the game", () => {
  const fuel = (clip: number, total: number) => held({ slot: 9, weapons: [{ slot: 9, type: 9, clip, total }] })?.ammo;
  expect(fuel(100, 500)).toBe("10 | 40");
  expect(fuel(57, 312)).toBe("5 | 25"); // 255 are left, not 312 less 57 in tenths
  expect(fuel(100, 57)).toBe("5");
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
