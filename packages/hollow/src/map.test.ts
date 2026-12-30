import { expect, test } from "vitest";
import { bounds, dragged, edge, glide, inView, kept, labelSpot, resting, scales, spread, toMap, toScreen, whole, nextStep, zoomed } from "./map.ts";

const size = { w: 500, h: 300 };
const view = { x: 0, y: 0, scale: 50 };
const rooms = [
  { zone: "A", x: 0, y: 0, w: 2, h: 1 },
  { zone: "A", x: 4, y: 2, w: 2, h: 2 },
  { zone: "B", x: -10, y: 0, w: 2, h: 2 },
];

test("up on the map is up on the screen", () => {
  expect(toScreen(view, size, 1, 1)).toEqual({ x: 300, y: 100 });
});

test("the map follows the finger", () => {
  const after = dragged(view, 50, 50);
  expect(toScreen(after, size, 0, 0)).toEqual({ x: 300, y: 200 });
});

test("a room half outside is still drawn, one far away is not", () => {
  expect(inView(view, size, { x: 5.5, y: 0, w: 2, h: 1 })).toBe(true);
  expect(inView(view, size, { x: 9, y: 0, w: 2, h: 1 })).toBe(false);
});

test("a drag cannot lose the map", () => {
  expect(kept({ x: 99, y: -99, scale: 50 }, rooms)).toMatchObject({ x: 5, y: -1 });
  expect(kept({ x: 99, y: 0, scale: 50 }, [])).toMatchObject({ x: 99 });
});

test("without a place the view rests on the area, then on everything", () => {
  expect(resting(rooms, "B")).toEqual({ x: -10, y: 0 });
  expect(resting(rooms, "C")).toEqual({ x: -3, y: 1 });
  expect(resting([], "A")).toBeUndefined();
  expect(bounds([])).toBeUndefined();
});

test("an area's name sits above it", () => {
  expect(labelSpot(rooms, "A")).toEqual({ x: 2, y: 3 });
  expect(labelSpot(rooms, "C")).toBeUndefined();
});

test("the whole map fits, and a small one is not blown up", () => {
  const all = whole(rooms, size)!;
  expect(toScreen(all, size, -11, 0).x).toBeGreaterThan(0);
  expect(toScreen(all, size, 5, 0).x).toBeLessThan(500);
  expect(whole([rooms[0]!], size)?.scale).toBe(34);
  expect(whole([], size)).toBeUndefined();
});

test("a large map gets a step in between", () => {
  expect(scales([rooms[0]!], size)).toEqual([84, 48, 34]);
  expect(scales([...rooms, { x: 30, y: 0, w: 2, h: 2 }], size)).toHaveLength(4);
});

test("names do not cover each other", () => {
  const [a, b, c] = spread([
    { id: "a", x: 0, y: 50, w: 100, h: 20 },
    { id: "b", x: 20, y: 45, w: 100, h: 20 },
    { id: "c", x: 300, y: 48, w: 100, h: 20 },
  ]);
  expect(a).toMatchObject({ id: "a", y: 50 });
  expect(b).toMatchObject({ id: "c", y: 48 });
  expect(c).toMatchObject({ id: "b", y: 30 });
});

test("short ways glide, a stag ride jumps", () => {
  const step = glide({ x: 0, y: 0 }, { x: 1, y: 0 }, 100);
  expect(step.x).toBeGreaterThan(0.3);
  expect(step.x).toBeLessThan(0.6);
  expect(step.there).toBe(false);
  expect(glide({ x: 0, y: 0 }, { x: 9, y: 0 }, 16)).toEqual({ x: 9, y: 0, there: true });
});

test("something outside gets a spot on the edge", () => {
  expect(edge(view, size, 1, 1, 20)).toBeUndefined();
  expect(edge(view, size, 20, 0, 20)).toMatchObject({ x: 480, y: 150, angle: 0 });
  expect(edge(view, size, 0, -20, 20)).toMatchObject({ y: 280 });
});

test("a pinch keeps the point between the fingers in its place, within its limits", () => {
  const size = { w: 400, h: 200 };
  const view = { x: 3, y: -2, scale: 40 };
  const point = { x: 3 + (310 - 200) / 40, y: -2 - (50 - 100) / 40 };
  const now = zoomed(view, size, 1.5, 310, 50, 10, 120);
  expect(now.scale).toBe(60);
  expect(toScreen(now, size, point.x, point.y).x).toBeCloseTo(310);
  expect(toScreen(now, size, point.x, point.y).y).toBeCloseTo(50);
  expect(zoomed(view, size, 100, 310, 50, 10, 120).scale).toBe(120);
  expect(zoomed(view, size, 0.01, 310, 50, 10, 120).scale).toBe(10);
});

test("the zoom button goes on from where a pinch left off", () => {
  expect(nextStep([84, 48, 20], 84, false)).toBe(48);
  expect(nextStep([84, 48, 20], 110, false)).toBe(84);
  expect(nextStep([84, 48, 20], 60, false)).toBe(48);
  expect(nextStep([84, 48, 20], 20, true)).toBe(84);
  // A pinch that ends just above everything: the button still goes further out, as it says.
  expect(nextStep([84, 48, 22, 10], 10.5, false)).toBe(10);
});

test("labels at the top edge go below each other instead of out of sight", () => {
  const all = spread(
    [
      { x: 0, y: 30, w: 100, h: 18 },
      { x: 0, y: 29, w: 100, h: 18 },
      { x: 0, y: 2, w: 100, h: 18 },
    ],
    18,
  ).map((l) => l.y);
  expect(Math.min(...all)).toBeGreaterThanOrEqual(18);
  const sorted = [...all].sort((a, b) => a - b);
  expect(Math.min(sorted[1]! - sorted[0]!, sorted[2]! - sorted[1]!)).toBeGreaterThanOrEqual(18);
});

test("from the screen to the map and back", () => {
  const view = { x: 3, y: -2, scale: 40 };
  const at = toMap(view, size, 130, 40);
  const back = toScreen(view, size, at.x, at.y);
  expect([back.x, back.y]).toEqual([130, 40]);
});
