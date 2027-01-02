import { expect, test } from "vitest";
import { CLOSE, coverAt, edgeOf, farthest, overview, paintedAt, pan, TILE, tilesOf, together, within, zoom } from "./view.ts";

const size = { width: 500, height: 350 };
const v = { x: 10, y: 20, scale: 10 };

test("zooming keeps what is under the fingers, and has limits", () => {
  const z = zoom(v, 2, size, 1, { x: 350, y: 175 });
  expect(z).toEqual({ x: 15, y: 20, scale: 20 });
  expect(zoom(v, 100, size, 1).scale).toBe(CLOSE);
  expect(zoom(v, 0.001, size, 1).scale).toBe(1);
  expect(pan(v, 50, -20)).toEqual({ x: 5, y: 22, scale: 10 });
});

const LARGE = { left: 0, top: -10, right: 1900, bottom: 30 };
test("a very large level can be seen whole, and nobody gets lost in the dark", () => {
  expect(farthest(LARGE, size) * 1900).toBeLessThan(size.width);
  expect(within({ x: 9000, y: -400, scale: 1 }, LARGE, undefined)).toEqual({ x: 1900, y: -10, scale: 1 });
  expect(within({ x: 9000, y: 0, scale: 1 }, LARGE, [2500, 0])).toEqual({ x: 2500, y: 0, scale: 1 }); // he may be outside of it
  expect(overview(LARGE, size)).toMatchObject({ x: 950, y: 10 });
  expect(overview(undefined, size).scale).toBeGreaterThan(0);
});

test("the tiles cover the screen, the middle first, and are the same after a small step", () => {
  const { metres, scale, tiles } = tilesOf(v, size, 2);
  expect(metres).toBeCloseTo(TILE / 2 / scale);
  for (const [x, y] of [
    [-15, 2.5],
    [35, 2.5],
    [-15, 37.5],
    [35, 37.5],
  ] as const)
    expect(tiles.some((t) => t.column * metres <= x && (t.column + 1) * metres >= x && t.row * metres <= y && (t.row + 1) * metres >= y)).toBe(true);
  const [first] = tiles;
  expect(Math.hypot((first!.column + 0.5) * metres - v.x, (first!.row + 0.5) * metres - v.y)).toBeLessThan(metres);
  expect(new Set(tilesOf({ ...v, scale: 10.3 }, size, 2).tiles.map((t) => t.key)).has(first!.key)).toBe(true);
  expect(tilesOf({ ...v, scale: 0.15 }, size, 2.3).tiles.length).toBeLessThan(25);
  for (const s of [0.2, 1, 3, 9, 32]) expect(paintedAt(s) / s).toBeGreaterThan(0.9);
});

test("what would lie over each other is one, and comes apart closer up", () => {
  const list = [0, 3, 40].map((x) => ({ at: [x, 0, 0] as const }));
  expect(together(list, 5).map((s) => s.of.length)).toEqual([2, 1]);
  expect(together(list, 20)).toHaveLength(3);
});

test("what is off the screen is pointed at from its edge, clear of the buttons", () => {
  expect(edgeOf([11, 21, 0], v, size)).toBeUndefined();
  const right = edgeOf([1000, 20, 0], v, size)!;
  expect([right.turn, right.y]).toEqual([90, 0]);
  expect(right.x).toBeLessThan(size.width / 2 - 80);
  const up = edgeOf([10, -500, 0], v, size)!;
  expect(up.turn).toBe(0);
  expect(up.y).toBeGreaterThan(-size.height / 2);
});
test("one sees through houses and trees close up only", () => {
  expect([coverAt(1), coverAt(5)]).toEqual([1, 1]);
  expect(coverAt(9)).toBeLessThan(0.7);
  expect(coverAt(CLOSE)).toBeGreaterThan(0.1);
});
