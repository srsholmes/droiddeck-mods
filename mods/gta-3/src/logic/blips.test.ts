import type { Blip } from "@mods/gta-de";
import { expect, test } from "vitest";
import { nameOf, pickTarget, shown, stillTapped, tap } from "./blips.ts";

const me = { x: 0, y: 0 };
const blip = (id: number, x: number, more: Partial<Blip> = {}): Blip => ({ id, x, y: 0, z: 0, icon: 0, kind: 4, colour: 0, ...more });
const luigi = blip(1, 50, { icon: 13, kind: 5 });
const guns = blip(2, 10, { icon: 20 });
const far = blip(3, 900);

test("the waypoint wins, then the tapped marker, then the nearest that is not a shop", () => {
  expect(pickTarget([luigi, guns, far, blip(4, 999, { waypoint: true })], me, 2)?.id).toBe(4);
  expect(pickTarget([luigi, guns, far], me, 2)?.id).toBe(2);
  expect(pickTarget([luigi, guns, far], me)?.id).toBe(1);
  expect(pickTarget([far, luigi], me, 77)?.id).toBe(1);
  expect(pickTarget([guns], me)).toBeUndefined();
});
test("a tapped marker is let go by a second tap, when it is gone, and when a mission begins or ends", () => {
  const tapped = tap(undefined, guns, false)!;
  expect(tap(tapped, guns, false)).toBeUndefined();
  expect(tap(tapped, far, false)?.id).toBe(3);
  expect(stillTapped(tapped, [luigi, { ...guns, x: 11 }], false)).toBe(tapped);
  expect(stillTapped(tapped, [luigi, far], false)).toBeUndefined();
  expect(stillTapped(tapped, [blip(2, 10, { icon: 7 })], false)).toBeUndefined(); // the id went to another marker
  expect(stillTapped(tapped, [guns], true)).toBeUndefined();
});
test("on a mission the people who give missions go, as in the game", () => {
  expect(shown([luigi, far], true)).toEqual([far]);
  expect(shown([luigi, far], false)).toHaveLength(2);
});
test("names", () => {
  expect([nameOf(luigi, false), nameOf(far, true), nameOf(far, false), nameOf(blip(9, 1, { waypoint: true, icon: 28 }), true)]).toEqual([
    "Luigi",
    "Mission target",
    "Marker",
    "Waypoint",
  ]);
});
