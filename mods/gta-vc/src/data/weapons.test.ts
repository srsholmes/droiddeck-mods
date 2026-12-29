import { expect, test } from "vitest";
import { ammo, weapon } from "./weapons.ts";

test("the Uzi and the Mac have the pictures the game's own table gives them", () => {
  expect([weapon(23), weapon(24)]).toEqual([
    { name: "Uzi", picture: "T_hud_uzi2_BC" },
    { name: "Mac", picture: "T_hud_uzi_BC" },
  ]);
});
test("bullets as the game counts them", () => {
  const of = (type: number, clip: number, total: number) => ammo({ slot: 1, type, clip, total });
  expect(of(17, 11, 91)).toEqual({ clip: 11, rest: 80, total: 91 });
  expect(of(31, 495, 1500)).toEqual({ clip: 49, rest: 100, total: 150 }); // the flamethrower: a tenth
  expect(of(12, 1, 8)).toEqual({ rest: 8, total: 8 }); // one at a time: only how many
  expect(of(19, 1, 40)).toEqual({ rest: 40, total: 40 });
  expect([of(34, 1, 1), of(6, 1, 2), of(0, 0, 0)]).toEqual([undefined, undefined, undefined]); // detonator, bat, fists
});
