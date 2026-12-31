import { expect, test } from "vitest";
import { found, knownNow } from "./ammo.ts";

const kind = (id: string, n: number, on = false) => ({ id, n, in: on });
const net = { ammo: [kind("Net", 12, true), kind("Fire", 0), kind("Glue", 0)] };

test("a kind is known once there was some of it, and stays so", () => {
  const known = knownNow([], [{ ammo: [kind("Net", 0, true), kind("Fire", 3), kind("Glue", 0)] }], "Harbour");
  expect(known).toEqual(["Net", "Fire"]);
  expect(knownNow(known, [net], "Harbour")).toBe(known);
  expect(knownNow(known, [], undefined)).toBe(known);
  expect(found(net, known).map((a) => a.id)).toEqual(["Net", "Fire"]);
});
test("a kind never found is not shown", () => {
  expect(found(net, []).map((a) => a.id)).toEqual(["Net"]);
});
test("a new game forgets what an earlier one had found", () => {
  expect(knownNow(["Net", "Fire"], [net], "1-Welcome")).toEqual(["Net"]);
});
