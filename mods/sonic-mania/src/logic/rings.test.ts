import { expect, test } from "vitest";
import { arrowTo, nearest, ringList } from "./rings.ts";

const rings = [
  { id: 2, x: 3000, y: 100 },
  { id: 1, x: 900, y: 300 },
];
test("rings are listed from left to right, with the used ones", () => {
  expect(ringList(rings, { used: [2] }).map((r) => [r.id, r.used])).toEqual([
    [1, false],
    [2, true],
  ]);
  expect(ringList(rings, undefined).some((r) => r.used)).toBe(false);
});
test("the nearest open ring, in screens of the game", () => {
  const from = { x: 1000, y: 300 };
  expect(nearest(rings, undefined, from)).toMatchObject({ ring: { id: 1 }, far: "Close" });
  expect(nearest(rings, { used: [1] }, from)).toMatchObject({ ring: { id: 2 }, far: "5 screens" });
  expect(nearest(rings, { used: [1] }, { x: 2600, y: 100 })?.far).toBe("1 screen");
  expect(nearest(rings, { used: [1, 2] }, from)).toBeUndefined();
  expect(nearest(rings, { closed: true }, from)).toBeUndefined();
});
test("the arrow stands at the border, points the way, and keeps off the buttons", () => {
  const box = { left: 30, top: 70, right: 500, bottom: 300 };
  const corner = { left: 400, top: 260 };
  const from = { x: 270, y: 180 };
  expect(arrowTo(from, { x: 9000, y: 180 }, box, corner)).toEqual({ x: 500, y: 180, angle: 0 });
  expect(arrowTo(from, { x: 270, y: -4000 }, box, corner)).toEqual({ x: 270, y: 70, angle: -90 });
  expect(arrowTo(from, { x: 5000, y: 8000 }, box, corner)).toMatchObject({ y: 300 });
  expect(arrowTo(from, { x: 9000, y: 4400 }, box, corner)).toMatchObject({ x: 500, y: 260 });
  expect(arrowTo(from, from, box, corner)).toMatchObject({ x: 270, y: 180 });
});
