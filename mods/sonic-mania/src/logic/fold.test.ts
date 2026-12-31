import { expect, test } from "vitest";
import { fold, folded } from "./fold.ts";

const room = { width: 520, height: 280 };
test("a long act is folded, a high one is not, and both stay in the room", () => {
  const long = fold({ width: 32000, height: 3072 }, room, 10);
  expect(long.lines).toBeGreaterThan(1);
  expect(long.lines * long.height + (long.lines - 1) * 10).toBeLessThanOrEqual(280.001);
  expect(long.width).toBeLessThanOrEqual(520.001);
  const high = fold({ width: 4096, height: 7168 }, room, 10);
  expect(high.lines).toBe(1);
  expect(high.height).toBeCloseTo(280);
  expect(high.left).toBeGreaterThan(0);
});
test("a place in the second half is on the second line", () => {
  const f = fold({ width: 16384, height: 2048 }, room, 10);
  expect(f.lines).toBe(2);
  const [a, b] = [folded(f, { x: 100, y: 500 }), folded(f, { x: 8192 + 100, y: 500 })];
  expect(b.x).toBeCloseTo(a.x);
  expect(b.y - a.y).toBeCloseTo(f.height + 10);
  expect(folded(f, { x: 16384, y: 0 }).x).toBeCloseTo(f.left + f.width);
});
