import { expect, test } from "vitest";
import { weaponInHand } from "./weapon.ts";

test("what it is loaded with says which weapon it is", () => {
  expect(weaponInHand({ type: "9mm" })?.name).toBe("Glock");
  expect(weaponInHand({ type: "9mm", altType: "mp5grenade" })?.name).toBe("MP5");
  expect(weaponInHand({ type: "buckshot" })?.icon).toBe("weapon_shotgun");
  expect(weaponInHand({ noAmmo: true })?.name).toBe("Crowbar");
});

test("two guns with the same ammo are not guessed at, and nothing in hand is nothing", () => {
  expect(weaponInHand({ type: "energy" })?.name).toBe("Tau or Gluon");
  expect(weaponInHand({})).toBeUndefined();
});
