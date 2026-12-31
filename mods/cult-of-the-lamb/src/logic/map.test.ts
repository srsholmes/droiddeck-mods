import { expect, test } from "vitest";
import type { MapNode } from "../protocol.ts";
import { layOut, walked } from "./map.ts";

const n = (x: number, y: number, more: Partial<MapNode> = {}): MapNode => ({ x, y, at: [x, y * 2.5], state: "later", to: [], ...more });

test("the way in is at the bottom, the boss on top, inside the box", () => {
  const { spots, height } = layOut([n(1, 0), n(0, 1), n(2, 1), n(1, 2)], 300, 400, 60, 30);
  expect(height).toBe(400);
  expect(spots.map((s) => s.y)).toEqual([370, 200, 200, 30]);
  expect(spots[0]!.x).toBe(150);
  expect(spots[1]!.x).toBeGreaterThanOrEqual(30);
  expect(spots[2]!.x).toBeLessThanOrEqual(270);
});

test("a long map grows instead of squeezing", () => {
  const { spots, height } = layOut(
    Array.from({ length: 11 }, (_, y) => n(0, y)),
    300,
    400,
    60,
    30,
  );
  expect(height).toBe(660);
  expect(spots[0]!.y - spots[1]!.y).toBe(60);
});

test("none and one", () => {
  expect(layOut([], 300, 400, 60, 30).spots).toEqual([]);
  expect(layOut([n(3, 0)], 300, 400, 60, 30).spots[0]).toMatchObject({ x: 150, y: 200 });
});

test("only the way that was taken counts as walked", () => {
  expect(walked(n(0, 0, { state: "done" }), n(0, 1, { state: "here" }))).toBe(true);
  expect(walked(n(0, 0, { state: "here" }), n(0, 1, { state: "next" }))).toBe(false);
});

test("places beside each other never touch: a wide map grows past its box", () => {
  const wide = Array.from({ length: 6 }, (_, x) => ({ x, y: x % 2, at: [x, x % 2] as [number, number], state: "later" as const, to: [] }));
  const { spots, width } = layOut([...wide, { ...wide[0]!, x: 9, at: [0.8, 0] }], 200, 300, 60, 30, 50);
  const row = spots
    .filter((s) => s.node.y === 0)
    .map((s) => s.x)
    .sort((a, b) => a - b);
  for (let i = 1; i < row.length; i++) expect(row[i]! - row[i - 1]!).toBeGreaterThanOrEqual(49.9);
  expect(width).toBeGreaterThan(200);
  expect(row[0]).toBeGreaterThanOrEqual(29.9);
});
