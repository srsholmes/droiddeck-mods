import type { Blip } from "@mods/gta-de";
import { expect, test } from "vitest";
import { nearest, onScreen, placed, type View } from "./view.ts";

const view: View = { at: { x: 100, y: 50 }, scale: 2, width: 600, height: 400 };
const blip = (x: number, y: number, more: Partial<Blip> = {}) => ({ id: 1, icon: 13, kind: 4, colour: 0, x, y, ...more }) as Blip;

test("north is up and the middle is where you look", () => {
  expect(onScreen(view, { x: 100, y: 50 })).toEqual({ x: 300, y: 200 });
  expect(onScreen(view, { x: 110, y: 60 })).toEqual({ x: 320, y: 180 });
});

test("people wait at the edge, shops only when they are the target", () => {
  expect(placed(view, blip(110, 60), undefined)).toEqual({ x: 320, y: 180, off: false });
  expect(placed(view, blip(5000, 50), undefined)).toEqual({ x: 522, y: 200, off: true });
  const shop = blip(5000, 50, { icon: 17 });
  expect(placed(view, shop, undefined)).toBeUndefined();
  expect(placed(view, shop, shop)).toMatchObject({ off: true });
});

test("a shop is not shown under the distance", () => {
  const at = { x: 100 - 100, y: 50 + 80 }; // 100, 40 on the screen
  expect(placed(view, blip(at.x, at.y, { icon: 17 }), undefined)).toBeUndefined();
  expect(placed(view, blip(at.x, at.y, { icon: 17 }), blip(0, 0))).toBeUndefined();
  expect(placed(view, blip(110, 60, { icon: 17 }), undefined)).toEqual({ x: 320, y: 180, off: false }); // elsewhere it is
});

test("a tap is for the nearest mark within a fingertip", () => {
  const marks = new Map([[7, { x: 100, y: 100 }], [8, { x: 130, y: 100 }]]); // prettier-ignore
  expect(nearest({ x: 112, y: 104 }, marks)).toBe(7);
  expect(nearest({ x: 118, y: 104 }, marks)).toBe(8);
  expect(nearest({ x: 100, y: 123 }, marks)).toBeUndefined();
  expect(nearest({ x: 100, y: 100 }, new Map())).toBeUndefined();
});
