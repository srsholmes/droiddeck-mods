import { expect, test } from "vitest";
import { findEdges } from "./drawing.ts";

const points = (...alphas: number[]) => Uint8ClampedArray.from(alphas.flatMap((a) => [255, 255, 255, a]));

test("near a line is solid, far from it is nothing, and the box holds what is left", () => {
  const rgba = points(0, 80, 0, 0, /**/ 0, 128, 255, 0, /**/ 60, 0, 108, 0);
  expect(findEdges(rgba, 4)).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  const alpha = [...rgba].filter((_, i) => i % 4 === 3);
  expect(alpha.slice(0, 9)).toEqual([0, 0, 0, 0, 0, 255, 255, 0, 0]);
  expect(alpha[10]).toBeGreaterThan(90);
  expect(alpha[10]).toBeLessThan(165);
});

test("a picture without lines has no box", () => {
  expect(findEdges(points(0, 0, 40, 0), 2)).toBeUndefined();
});
