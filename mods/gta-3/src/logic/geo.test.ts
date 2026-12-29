import { expect, test } from "vitest";
import { atEdge } from "./geo.ts";

test("what lies outside sticks to the edge, on the line to it", () => {
  const box = { left: 0, top: 0, right: 100, bottom: 100 };
  const me = { x: 50, y: 50 };
  expect(atEdge(me, { x: 60, y: 70 }, box)).toEqual({ x: 60, y: 70, off: false });
  expect(atEdge(me, { x: 250, y: 50 }, box)).toEqual({ x: 100, y: 50, off: true });
  expect(atEdge(me, { x: 50, y: -150 }, box)).toEqual({ x: 50, y: 0, off: true });
  expect(atEdge(me, { x: 150, y: 250 }, box)).toEqual({ x: 75, y: 100, off: true });
});
