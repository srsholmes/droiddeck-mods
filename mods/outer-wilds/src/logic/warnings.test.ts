import { expect, test } from "vitest";
import type { Ship, Suit } from "../protocol.ts";
import { clock, warning } from "./warnings.ts";

const suit: Suit = { wearing: true, oxygen: 1, oxygenSeconds: 450, fuel: 1, health: 1, leak: false, refilling: false };
const ship: Ship = { state: "ok", aboard: false, reactor: false, noPower: false, fuel: 1, oxygen: 1, damaged: [] };
const say = (s: Partial<Suit>, p: Partial<Ship> = {}) => warning({ ...suit, ...s }, { ...ship, ...p })?.text;

test("nothing to say when all is well or nothing is known", () => {
  expect(say({})).toBeUndefined();
  expect(warning(undefined, undefined)).toBeUndefined();
});

test("the most dangerous first", () => {
  expect(say({ oxygenSeconds: 40, leak: true }, { reactor: true })).toBe("Oxygen!");
  expect(say({ leak: true }, { reactor: true })).toBe("Reactor failing");
  expect(say({ leak: true, fuel: 0 })).toBe("Suit leaking");
  expect(say({ health: 0.2, fuel: 0 })).toBe("Health low");
  expect(say({ fuel: 0.1 }, { damaged: [{ name: "Leg", kind: "part" }] })).toBe("Jet fuel low");
  expect(say({}, { damaged: [{ name: "Leg", kind: "part" }] })).toBe("Ship damaged");
  expect(say({}, { state: "lost", reactor: true })).toBe("Ship lost");
});

test("no alarm for tanks that are being filled, or without the suit", () => {
  expect(say({ oxygenSeconds: 40, fuel: 0.1, refilling: true })).toBeUndefined();
  expect(say({ wearing: false, oxygenSeconds: 0, fuel: 0 })).toBeUndefined();
});

test("time reads like a clock", () => {
  expect(clock(0)).toBe("0:00");
  expect(clock(312)).toBe("5:12");
  expect(clock(3700)).toBe("1:01:40");
});
