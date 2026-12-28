import { expect, test } from "vitest";
import { atEdge, bearing, distanceText, metres } from "./geo.ts";

test("distance and bearing in the game's axes", () => {
  expect(metres({ x: 0, y: 0 }, { x: 30, y: 40 })).toBe(50);
  expect([0, 90, 180, 270].map((_, i) => bearing({ x: 0, y: 0 }, [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }][i]!))).toEqual([0, 90, 180, 270]);
});
test("distance text is calm", () => {
  expect([4, 14, 638, 994, 996, 1276].map(distanceText)).toEqual(["Here", "10 m", "640 m", "990 m", "1.0 km", "1.3 km"]);
});
test("what lies outside sticks to the edge, on the line to it", () => {
  const box = { left: 0, top: 0, right: 100, bottom: 100 };
  const me = { x: 50, y: 50 };
  expect(atEdge(me, { x: 60, y: 70 }, box)).toEqual({ x: 60, y: 70, off: false });
  expect(atEdge(me, { x: 250, y: 50 }, box)).toEqual({ x: 100, y: 50, off: true });
  expect(atEdge(me, { x: 50, y: -150 }, box)).toEqual({ x: 50, y: 0, off: true });
  expect(atEdge(me, { x: 150, y: 250 }, box)).toEqual({ x: 75, y: 100, off: true });
});
