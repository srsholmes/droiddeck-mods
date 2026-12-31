import { expect, test } from "vitest";
import { edge, follow, rests, type Point } from "./follow.ts";

test("a runner at 1000 pixels a second is never far from the truth, and never jumps", () => {
  let drawn: Point | undefined;
  let last: Point | undefined;
  for (let ms = 0; ms < 3000; ms += 16) {
    const told = Math.floor(ms / 200) * 200;
    drawn = follow(drawn, { x: told, y: 0, vx: 1000, vy: 0 }, ms - told, 16);
    expect(Math.abs(drawn.x - ms)).toBeLessThan(100);
    if (last) expect(drawn.x - last.x).toBeLessThan(25);
    if (last) expect(drawn.x).toBeGreaterThanOrEqual(last.x);
    last = drawn;
  }
});
test("a warp is cut, not glided", () => {
  expect(follow({ x: 0, y: 0 }, { x: 5000, y: 40, vx: 0, vy: 0 }, 0, 16)).toEqual({ x: 5000, y: 40 });
});
test("without news, as in a pause, he goes back to where he was told to be, and then the drawing rests", () => {
  const at = { x: 100, y: 0, vx: 600, vy: 0 };
  let drawn: Point = { x: 100, y: 0 };
  let farthest = 0;
  for (let age = 0; age < 3000; age += 16) {
    drawn = follow(drawn, at, age, 16);
    farthest = Math.max(farthest, drawn.x);
  }
  expect(farthest).toBeGreaterThan(200);
  expect(farthest).toBeLessThan(281);
  expect(drawn.x).toBeCloseTo(100, 0);
  expect(rests(drawn, at, 3000)).toBe(true);
  expect(rests({ x: 100, y: 0 }, at, 100)).toBe(false);
  expect(rests({ x: 100, y: 0 }, { ...at, vx: 0 }, 0)).toBe(true);
});
test("a clock that goes back moves nothing", () => {
  expect(follow({ x: 0, y: 0 }, { x: 100, y: 0, vx: 600, vy: 0 }, -10, -10)).toEqual({ x: 0, y: 0 });
});
test("the view stops at the ends of the act, and a small act stands in its middle", () => {
  expect(edge(500, 200, 1000)).toBe(400);
  expect(edge(20, 200, 1000)).toBe(0);
  expect(edge(990, 200, 1000)).toBe(800);
  expect(edge(50, 200, 100)).toBe(-50);
});
