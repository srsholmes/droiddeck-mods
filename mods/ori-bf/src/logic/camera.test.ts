import { expect, test } from "vitest";
import { type Camera, drag, fit, fitNearest, glide, hold, toScreen, WALKING, zoom } from "./camera.ts";
import { boxAround, inside } from "./geometry.ts";

const size = { width: 500, height: 400 };
const camera: Camera = { x: 100, y: 50, scale: 2 };

test("up in the game is up on the panel", () => {
  expect(toScreen(camera, size, 100, 50)).toEqual({ x: 250, y: 200 });
  expect(toScreen(camera, size, 110, 60)).toEqual({ x: 270, y: 180 });
});

test("fit shows the whole box between the edges", () => {
  const edge = { top: 40, right: 80, bottom: 100, left: 20 };
  const box = { left: 0, right: 800, bottom: 0, top: 200 };
  const c = fit(box, size, edge);
  const [a, b] = [toScreen(c, size, box.left, box.top), toScreen(c, size, box.right, box.bottom)];
  expect(a.x).toBeCloseTo(20);
  expect(b.x).toBeCloseTo(420);
  expect(a.y).toBeGreaterThan(40);
  expect(b.y).toBeLessThan(300);
  expect(fit({ left: 0, right: 1, bottom: 0, top: 1 }, size, edge).scale).toBe(WALKING);
});

test("the map stays under the finger", () => {
  const at = toScreen(drag(camera, 30, -20), size, 100, 50);
  expect(at).toEqual({ x: 280, y: 180 });
  const point = { x: 400, y: 100 };
  const before = { x: camera.x + (point.x - 250) / 2, y: camera.y - (point.y - 200) / 2 };
  const after = toScreen(zoom(camera, size, 1.5, point), size, before.x, before.y);
  expect(after.x).toBeCloseTo(400);
  expect(after.y).toBeCloseTo(100);
  expect(zoom(camera, size, 100, point).scale).toBe(5);
});

test("the map cannot be lost off the edge", () =>
  expect(hold({ x: 9999, y: -9999, scale: 1 }, { left: 0, right: 10, bottom: 0, top: 10 })).toMatchObject({ x: 10, y: 0 }));

test("gliding arrives", () => {
  let c: Camera = { x: 0, y: 0, scale: 0.5 };
  let steps = 0;
  while (c !== camera && steps++ < 500) c = glide(c, camera, 16);
  expect(c).toBe(camera);
  expect(steps).toBeLessThan(150);
});

test("shapes", () => {
  expect(inside([0, 0, 10, 0, 0, 10], 2, 2)).toBe(true);
  expect(inside([0, 0, 10, 0, 0, 10], 8, 8)).toBe(false);
  expect(
    boxAround([
      [0, 1, 5, -2],
      [9, 3],
    ]),
  ).toEqual({ left: 0, right: 9, bottom: -2, top: 3 });
  expect(boxAround([])).toBeUndefined();
});

test("a view of far places stays near enough to read the rooms, with Ori and the nearest place in it", () => {
  const edge = { top: 48, right: 84, bottom: 128, left: 30 };
  const page = { width: 538, height: 405 };
  const ori = { x: 500, y: 0 };
  const places = [
    [500, 420],
    [490, 60],
    [510, 90],
  ];
  const seen = (c: Camera, x: number, y: number) => {
    const at = toScreen(c, page, x, y);
    return at.x >= edge.left && at.x <= page.width - edge.right && at.y >= edge.top && at.y <= page.height - edge.bottom;
  };
  const view = fitNearest(places, ori, page, edge);
  expect(view.scale).toBeGreaterThan(1.1);
  expect([seen(view, 500, 0), seen(view, 490, 60), seen(view, 510, 90), seen(view, 500, 420)]).toEqual([true, true, true, false]);
  // A single place is always shown, however far.
  const alone = fitNearest([[500, 420]], ori, page, edge);
  expect([seen(alone, 500, 0), seen(alone, 500, 420)]).toEqual([true, true]);
});
