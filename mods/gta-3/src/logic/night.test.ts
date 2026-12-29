import type { MapFile } from "@mods/gta-de";
import { expect, test } from "vitest";
import { LAYERS, lamps, tiles } from "./night.ts";

const names = ["MI_Black_01", "MI_Green_01", "MI_Radar_Ocean"];
const run = (colour: number, level: number, corners: number[]) => ({ colour, level, corners: new Uint16Array(corners) });
const map: MapFile = {
  colours: names.map((name) => ({ name, css: "", rgb: [0, 0, 0] })),
  pieces: [
    {
      points: new Int16Array([0, 0, 300, 0, 0, 300, 3000, 0]),
      box: [0, 0, 3000, 300],
      runs: [run(0, -900, [0, 1, 2]), run(1, -100, [0, 1, 2]), run(-1, 0, [0, 1, 2]), run(0, -5, [1, 3, 2])],
    },
    { points: new Int16Array([0, 0, 9, 0, 0, 9]), box: [0, 0, 9, 9], runs: [run(2, 0, [0, 1, 2])] },
  ],
};

test("roads come after the land whatever height the file gives, and the sea is left out", () => {
  const all = tiles(map);
  expect(all).toHaveLength(1);
  const filled = all[0]!.layers.flatMap((l, i) => (l.length ? [[LAYERS[i]!.what, l.length]] : []));
  expect(filled).toEqual([
    ["land", 6],
    ["road", 12],
  ]);
  expect(all[0]!.layers.find((l) => l.length === 6)).toEqual([0, 0, 30, 0, 0, 30]);
});
test("lamps stand on roads and keep their distance", () => {
  expect(lamps(tiles(map), 50)).toEqual([
    [10, 10],
    [110, 10],
  ]);
  expect(lamps(tiles(map), 200)).toHaveLength(1);
});
