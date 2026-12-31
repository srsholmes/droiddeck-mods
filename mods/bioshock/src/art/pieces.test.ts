import { expect, test } from "vitest";
import { lie } from "./pieces.ts";

test("a picture is turned a quarter to the right", () => {
  const point = (n: number) => [n, n, n, 255];
  const upright = new Uint8ClampedArray([1, 2, 3, 4, 5, 6].flatMap(point)); // two wide, three high
  expect([...lie(upright, 2, 3)]).toEqual([5, 3, 1, 6, 4, 2].flatMap(point));
});
