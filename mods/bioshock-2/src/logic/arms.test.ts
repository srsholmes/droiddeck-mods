import { expect, test } from "vitest";
import { chosen, inOrder, inside, kindsOf, knownNow, learn, rounds } from "./arms.ts";

const net = {
  id: "PlayerNetGun",
  slot: 2,
  ammo: [
    { id: "Net", n: 12, on: true },
    { id: "Fire", n: 0, on: false },
    { id: "Glue", n: 0, on: false },
  ],
};
const lamp = { id: "PlayerLamp", slot: 1, ammo: [] };

test("a kind is known once there was some of it, and stays so", () => {
  const known = learn([], [net]);
  expect(known).toEqual(["Net"]);
  const later = learn(known, [{ ...net, ammo: net.ammo.map((a) => ({ ...a, n: a.id === "Fire" ? 3 : 0 })) }]);
  expect(later).toEqual(["Net", "Fire"]);
  expect(learn(later, [net])).toBe(later);
});
test("a kind never found is counted, not named", () => {
  expect(kindsOf(net, ["Net", "Fire"])).toEqual({ ammo: net.ammo.slice(0, 2), unseen: 1 });
  expect(kindsOf(net, []).ammo.map((a) => a.id)).toEqual(["Net"]);
});
test("a new game forgets what an earlier one had found", () => {
  const stored = ["Net", "Fire"];
  expect(knownNow(stored, [net], "Harbour")).toBe(stored);
  expect(knownNow(stored, [net], undefined)).toBe(stored);
  expect(knownNow(stored, [net], "Prelude-2")).toEqual(["Net"]);
  const fresh = ["Net"];
  expect(knownNow(fresh, [net], "Prelude-2")).toBe(fresh);
});
test("order and rounds", () => {
  expect(inOrder([net, lamp]).map((w) => w.id)).toEqual(["PlayerLamp", "PlayerNetGun"]);
  expect(rounds(net)).toBe(12);
  expect(rounds(lamp)).toBeUndefined();
});
test("what is in a weapon is left out where it takes one kind only, also while that is used up", () => {
  const drill = { id: "PlayerDrill", slot: 1, ammo: [{ id: "Fuel", n: 65, on: true }] };
  expect(inside({ ...drill, loaded: 65 })).toBeUndefined();
  expect(inside({ ...drill, loaded: 60 })).toBeUndefined();
  expect(inside({ ...net, loaded: 12 })).toBe(12);
  expect(inside(lamp)).toBeUndefined();
});
test("the kind in a weapon is marked only where there are several", () => {
  const fuel = { id: "Fuel", n: 65, on: true };
  expect(chosen({ id: "PlayerDrill", slot: 1, ammo: [fuel] }, fuel)).toBe(false);
  expect(net.ammo.map((a) => chosen(net, a))).toEqual([true, false, false]);
});
