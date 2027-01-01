import { expect, test } from "vitest";
import type { MapFile } from "../files.ts";
import { houseBetween } from "./houses.ts";

/** A rectangle in metres as two triangles. */
function map(...shapes: [material: string, level: number, x0: number, y0: number, x1: number, y1: number][]): MapFile {
  const names = ["MI_White_01", "MI_Green_01"];
  const points = new Int16Array(shapes.flatMap(([, , x0, y0, x1, y1]) => [x0, y0, x1, y0, x1, y1, x0, y1].map((v) => v * 10)));
  const runs = shapes.map(([name, level], i) => ({
    colour: names.indexOf(name),
    level,
    corners: new Uint16Array([0, 1, 2, 0, 2, 3, 0, 0, 0].map((c) => 4 * i + c)),
  }));
  return {
    colours: names.map((name) => ({ name, css: "", rgb: [0, 0, 0] as [number, number, number] })),
    pieces: [{ points, runs, box: [-1000, -1000, 1000, 1000] }],
  };
}
const [road, yard] = [{ x: 0, y: 0 }, { x: 40, y: 0 }]; // prettier-ignore

test("a building between the road and the yard is in the way, a lawn or one beside it is not", () => {
  const lawn = ["MI_Green_01", 0, -50, -50, 50, 50] as const;
  expect(houseBetween(map([...lawn], ["MI_White_01", 1, 15, -20, 25, 20]), road, yard)).toBe(true);
  expect(houseBetween(map([...lawn], ["MI_White_01", 1, 15, 5, 25, 20]), road, yard)).toBe(false);
  expect(houseBetween(map([...lawn]), road, yard)).toBe(false);
});
test("the building you go to is not in the way, another before it is", () => {
  const goal = ["MI_White_01", 0, 30, -20, 60, 20] as const;
  expect(houseBetween(map([...goal]), road, yard)).toBe(false);
  expect(houseBetween(map([...goal], ["MI_White_01", 0, 10, -20, 20, 20]), road, yard)).toBe(true);
});
