import { expect, test } from "vitest";
import { edgeOf, levelFor, levelScale, tileBox, tilesIn, toScreen, toWorld, type View } from "./tiles.ts";

const view: View = { at: { x: 100, y: -50 }, scale: 1, width: 400, height: 200 };

test("screen and world agree, north is up", () => {
  expect(toScreen(view, { x: 100, y: 0 })).toEqual({ x: 200, y: 50 });
  expect(toWorld(view, { x: 200, y: 50 })).toEqual({ x: 100, y: 0 });
});
test("tiles cover the view and stay in the world", () => {
  const boxes = tilesIn(view, 3000).map(tileBox);
  for (const p of [
    { x: 0, y: 0 },
    { x: 399, y: 199 },
  ].map((s) => toWorld(view, s)))
    expect(boxes.some(([w, s, e, n]) => p.x >= w && p.x <= e && p.y >= s && p.y <= n)).toBe(true);
  expect(tilesIn({ ...view, at: { x: 9000, y: 0 } }, 3000)).toEqual([]);
});
test("tiles are never blown up much", () => {
  for (const s of [0.2, 0.3, 0.7, 1.1, 1.9, 2.9]) expect(s / levelScale(levelFor(s))).toBeLessThan(1.6);
});
test("points at what is outside the picture", () => {
  const inset = { top: 10, right: 50, bottom: 10, left: 10 };
  expect(edgeOf(view, { x: 200, y: 100 }, inset)).toBeUndefined();
  expect(edgeOf(view, { x: 2000, y: 100 }, inset)).toEqual({ x: 350, y: 100, angle: 0 });
  expect(edgeOf(view, { x: 200, y: -500 }, inset)).toMatchObject({ x: 200, y: 10 });
});
