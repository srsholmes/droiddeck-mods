import { expect, test } from "vitest";
import { beside, camera, heading, readable } from "./camera.ts";

const free = { x: 10, y: 60, width: 400, height: 200 };

test("a place that fits lies in the middle of the free part, whoever stands where", () => {
  const frame = { x: 100, y: 0, width: 40, height: 40 };
  const c = camera(frame, free, { x: 101, y: 1 });
  expect(c.scale).toBe(3.6);
  expect([c.x + 120 * c.scale, c.y + 20 * c.scale]).toEqual([210, 160]);
});
test("a large one follows you, but not past its edge", () => {
  const frame = { x: 0, y: 0, width: 1000, height: 1000 };
  const c = camera(frame, free, { x: 500, y: 2 });
  expect(c.scale).toBe(1.95);
  expect(c.x + 500 * c.scale).toBeCloseTo(210);
  expect(c.y).toBe(60);
});
test("without you all of it is shown; the finger and the buttons move it", () => {
  const frame = { x: 0, y: 0, width: 100, height: 100 };
  expect(camera(frame, free, undefined).scale).toBe(2);
  expect(camera(frame, free, undefined, 9).scale).toBe(5);
  const [a, b] = [camera(frame, free, undefined), camera(frame, free, undefined, 1, { x: 5, y: -7 })];
  expect([b.x - a.x, b.y - a.y]).toEqual([5, -7]);
});
test("north is up, and standing still keeps the way you faced", () => {
  const at = { x: 5, y: 5 };
  expect([{ x: 5, y: 3 }, { x: 7, y: 5 }, { x: 5, y: 7 }].map((to) => heading(at, to))).toEqual([0, 90, 180]); // prettier-ignore
  expect(heading(at, { x: 5.1, y: 5 })).toBeUndefined();
  expect(heading(undefined, at)).toBeUndefined();
});
test("a name at the side moves in, past the buttons; one whose exit is out of the window doesn't", () => {
  const buttons = { x: 450, y: 60, width: 50, height: 100 };
  const at = (x: number, y: number) => beside(x, y, 100, 20, 500, buttons);
  expect([at(200, 0), at(490, 0), at(490, 100), at(10, 100), at(490, 160)]).toEqual([150, 400, 350, 0, 400]);
  expect([at(-1, 0), at(501, 0)]).toEqual([-51, 451]);
});
test("labels never lie over each other, over you, or half outside", () => {
  const label = (x: number, y: number) => ({ x, y, width: 50, height: 20 });
  const window = { x: 0, y: 0, width: 200, height: 100 };
  const all = [label(0, 0), label(40, 10), label(100, 0), label(170, 50), label(0, 60)];
  expect(readable(all, window, [{ x: 10, y: 70, width: 5, height: 5 }])).toEqual([all[0], all[2]]);
});
