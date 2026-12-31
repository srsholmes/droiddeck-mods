import { expect, test } from "vitest";
import { closest, hue, roomColours } from "./colours.ts";

test("a room has the strongest colour of its part of the map; a grey one has none", () => {
  const rgba = new Uint8ClampedArray(240 * 180 * 4);
  const point = (x: number, y: number, c: number[]) => rgba.set([...c, 255], 4 * (y * 240 + x));
  point(13, 10, [40, 40, 0]);
  point(14, 10, [255, 255, 0]);
  point(30, 2, [160, 160, 160]);
  const rooms = roomColours(rgba);
  expect(rooms).toHaveLength(400);
  expect(rooms[21]).toEqual([255, 255, 0]);
  expect(rooms[2]).toBeUndefined();
});
test("the closest hue, around the circle too", () => {
  expect([hue([255, 0, 0]), hue([0, 255, 0]), hue([0, 0, 255]), hue([9, 9, 9])]).toEqual([0, 120, 240, 0]);
  expect(closest([[0, 255, 0], [255, 0, 40], [0, 0, 255]], [255, 30, 0])).toBe(1); // prettier-ignore
});
