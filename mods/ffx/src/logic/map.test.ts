import { expect, test } from "vitest";
import { comingFrom, explored, frame, freeCorner, heading, kept, markerRoom, route, shape, triangleAt, turned, waysTo } from "./map.ts";

/** A corridor of squares along the given cells, 40 units each. Neighbours repeat their shared points. */
function corridor(cells: [number, number][]) {
  const points: number[] = [];
  const triangles: number[] = [];
  for (const [c, r] of cells) {
    const n = points.length / 2;
    points.push(c * 40, r * 40, c * 40 + 40, r * 40, c * 40 + 40, r * 40 + 40, c * 40, r * 40 + 40);
    triangles.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return { angle: 0, points, triangles };
}
const bend = shape(
  corridor([
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [1, 2],
    [0, 2],
  ]),
);

test("the screen is turned as the game turns it, and up is up", () => {
  const [x, y] = turned(Math.PI / 2)(10, 0);
  expect([Math.round(x), Math.round(y)]).toEqual([0, -10]);
  expect(turned(0)(3, 5)).toEqual([3, -5]);
  expect(heading(0, 0)).toBe(90); // along x is to the right
  expect(heading(Math.PI / 2, 0)).toBe(0);
});

test("pieces that repeat their points are still one area", () => {
  expect(bend.triangles).toHaveLength(14);
  expect(bend.neighbours.every((n) => n.length > 0)).toBe(true);
  expect(bend.width).toBeGreaterThan(25);
  expect(bend.width).toBeLessThan(45);
  expect(bend.box).toEqual({ x: 0, y: -120, w: 120, h: 120 });
});

test("the way goes round the bend, not across the gap", () => {
  const goal = [5, -100] as const;
  const line = route(bend, waysTo(bend, goal), [5, -20], goal);
  expect(line[0]).toEqual([5, -20]);
  expect(line.at(-1)).toEqual(goal);
  expect(Math.max(...line.map((p) => p[0]))).toBeGreaterThan(80);
});

test("no way where the paths don't meet", () => {
  const apart = shape(
    corridor([
      [0, 0],
      [5, 5],
    ]),
  );
  expect(route(apart, waysTo(apart, [210, -210]), [10, -10], [210, -210])).toEqual([]);
  expect(triangleAt(apart, [500, -500])).toBeGreaterThan(1);
});

test("explored squares: lowest bit first, rows go down from the corner", () => {
  const bits = "05" + "00".repeat(7) + "02" + "00".repeat(503);
  const fog = explored([-100, 200], bits);
  expect(fog.seen(-90, 190)).toBe(true);
  expect(fog.seen(-50, 190)).toBe(false);
  expect(fog.seen(-10, 190)).toBe(true);
  expect(fog.seen(-50, 150)).toBe(true);
  expect(fog.seen(9999, 0)).toBe(false);
  expect(fog.strips()).toHaveLength(3);
  expect(explored([0, 0], "").strips()).toEqual([]);
});

test("a small area fits; a long one is shown around you and stays filled to its edges", () => {
  expect(frame(bend, 400, 300, 20).whole).toBe(true);
  const long = shape(corridor(Array.from({ length: 200 }, (_, i) => [i, 0])));
  const near = frame(long, 400, 300, 20, [0, -20]);
  expect(near.whole).toBe(false);
  expect(near.scale * long.width).toBeCloseTo(11);
  expect(0 * near.scale + near.x).toBeCloseTo(20); // at the end there is nothing to centre on
  const middle = frame(long, 400, 300, 20, [4000, -20]);
  expect(4000 * middle.scale + middle.x).toBeCloseTo(200);
  expect(frame(long, 400, 300, 20, [0, -20], true).whole).toBe(true);
});

test("the goal is pointed at from where the way comes, not from its last little hook", () => {
  const way: [number, number][] = [
    [0, 0],
    [100, 0],
    [103, 4],
    [100, 6],
  ];
  expect(comingFrom(way, [100, 6], 40)).toEqual([0, 0]);
  expect(comingFrom(way, [100, 6], 5)).toEqual([100, 0]);
  expect(
    comingFrom(
      [
        [99, 6],
        [100, 6],
      ],
      [100, 6],
      40,
    ),
  ).toEqual([99, 6]);
});

test("a note goes to a corner where it covers no path, or nowhere", () => {
  const f = frame(bend, 400, 300, 14); // a square in the middle, 64 px free on both sides
  expect(freeCorner(bend, f, 400, 300, { w: 50, h: 28 })).toBe("bottom left");
  expect(freeCorner(bend, f, 400, 300, { w: 170, h: 28 })).toBeUndefined();
  const across = shape({ angle: 0, points: [0, 0, 400, 0, 0, 300], triangles: [0, 1, 2] });
  const still = { scale: 1, x: 0, y: 300, whole: true };
  /* no point of the triangle lies in the note, its long side runs through it */
  expect(freeCorner(across, still, 400, 300, { w: 230, h: 200 })).toBeUndefined();
  expect(["bottom right", "top right"]).toContain(freeCorner(across, still, 400, 300, { w: 90, h: 28 }));
});

test("the marker stays whole inside the map, its arrow too, whichever way it looks", () => {
  expect(markerRoom(undefined)).toEqual([34, 38, 34, 34]);
  expect(markerRoom(90)).toEqual([34, 38, 46, 34]); // the arrow's tip is on the right
  expect(markerRoom(270)[0]).toBe(46);
  expect(markerRoom(0)[1]).toBe(46);
  expect(markerRoom(180)[3]).toBe(46);
  expect(kept([398, 150], 400, 300, markerRoom(90))).toEqual([354, 150]);
  expect(kept([2, 299], 400, 300, markerRoom(90))).toEqual([34, 266]);
  expect(kept([200, 150], 400, 300, markerRoom(90))).toEqual([200, 150]);
});
