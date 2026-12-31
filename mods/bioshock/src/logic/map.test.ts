import { expect, test } from "vitest";
import { boxOf, sameMap, windowOf } from "./map.ts";

const A = { x: 0, y: 0, width: 300, height: 100 };
const B = { x: 400, y: 50, width: 100, height: 150 };

test("the box of a drawing", () => {
  expect(boxOf(["M10 20L30.5 20Q-4 8 10 20Z"])).toEqual({ x: -4, y: 8, width: 34.5, height: 12 });
  expect(boxOf([])).toBeUndefined();
});

test("all rooms fit in the window", () => {
  const w = windowOf([A, B], undefined, false)!;
  expect(w.x).toBeLessThan(0);
  expect(w.x + w.width).toBeGreaterThan(500);
  expect(w.y + w.height).toBeGreaterThan(200);
  expect(windowOf([], undefined, false)).toBeUndefined();
});

test("near is about the player's room, and falls back to everything", () => {
  const w = windowOf([A, B], B, true)!;
  expect(w.x + w.width / 2).toBe(450);
  expect(w.width).toBeLessThan(400);
  expect(windowOf([A, B], undefined, true)).toEqual(windowOf([A, B], undefined, false));
});

test("one small room does not fill the glass", () => {
  expect(windowOf([{ x: 5, y: 5, width: 10, height: 10 }], undefined, false)!.width).toBeGreaterThan(100);
});

test("maps with the same things are the same", () => {
  const room = {};
  expect(sameMap(new Map([["a", room]]), new Map([["a", room]]))).toBe(true);
  expect(sameMap(new Map([["a", room]]), new Map([["a", {}]]))).toBe(false);
  expect(sameMap(new Map([["a", room]]), new Map())).toBe(false);
});
