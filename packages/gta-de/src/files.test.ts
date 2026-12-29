import { expect, test } from "vitest";
import { pixels, readArt, readMap, readRoads, settle } from "./files.ts";

const bytes = (...parts: (Uint8Array | Int16Array | Uint16Array | Uint32Array | Float32Array)[]) =>
  new Uint8Array(Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)))).buffer;
const name = (s: string, n: number) => new TextEncoder().encode(s.padEnd(n, "\0"));
const head = (magic: string, format = 1) => [name(magic, 8), new Uint32Array([format, 0, 0])];

test("reads a map: colours, points, runs", () => {
  const map = readMap(
    bytes(
      ...head("GTADEMAP"),
      new Uint32Array([1]),
      name("MI_Green_01", 48),
      new Float32Array([0, 1, 0.2158605, 1]),
      new Uint32Array([1, 3, 1]),
      new Int16Array([0, -300]),
      new Uint32Array([3]),
      new Int16Array([-10, 0, 50, 0, 0, 70]),
      new Uint16Array([0, 1, 2]),
    ),
  );
  expect(map.colours).toEqual([{ name: "MI_Green_01", rgb: [0, 255, 128], css: "rgb(0 255 128)" }]);
  expect(map.pieces[0]).toMatchObject({ box: [-10, 0, 50, 70], runs: [{ colour: 0, level: -300 }] });
  expect([...map.pieces[0]!.runs[0]!.corners]).toEqual([0, 1, 2]);
});

test("a file that is empty, cut short or from another version is refused", () => {
  expect(() => readMap(new ArrayBuffer(0))).toThrow("not ready");
  expect(() => readMap(bytes(...head("GTADEMAP", 2), new Uint32Array([0, 0])))).toThrow("version");
  expect(() => readMap(bytes(...head("GTADEMAP"), new Uint32Array([0, 1, 9, 0])))).toThrow();
  expect(() => readArt(bytes(...head("GTADEART"), new Uint32Array([1]), new Uint16Array([1, 1, 4, 4]), new Uint32Array([800]), name("a", 1)))).toThrow(
    "cut short",
  );
});

test("reads the roads", () => {
  const file = (...ways: number[]) =>
    new Uint8Array(bytes(new Uint32Array([2, 1]), new Int16Array([10, -20, 35, 1, 0, 5, 0, 2]), new Uint16Array(ways), new Uint8Array([1, 0])));
  expect(readRoads(file(0, 1))).toEqual({
    places: [
      { x: 1, y: -2, z: 3.5, water: true, off: false },
      { x: 0, y: 0.5, z: 0, water: false, off: true },
    ],
    ways: [{ from: 0, to: 1, there: 1, back: 0 }],
  });
  expect(() => readRoads(file(0, 2))).toThrow("nowhere");
  expect(() => readRoads(file(0, 1).slice(0, 20))).toThrow("cut short");
});

test("a big ground plate far above the rest goes to the bottom, a roof stays", () => {
  const points = new Int16Array([0, 0, 100, 0, 100, 100, 5, 5, 9, 5, 9, 9]);
  const run = (level: number, big = true) => ({ colour: 0, level, corners: new Uint16Array(big ? [0, 1, 2] : [3, 4, 5]) });
  const levels = (...runs: ReturnType<typeof run>[]) => settle(runs, points, [0, 0, 100, 100]).map((r) => r.level);
  expect(levels(run(-300), run(-30), run(-550))).toEqual([-300, -551, -550]);
  expect(levels(run(-300), run(-30, false))).toEqual([-300, -30]);
  expect(levels(run(-300), run(-290))).toEqual([-300, -290]);
  expect(levels(run(-30))).toEqual([-30]);
});

test("decodes pictures", () => {
  const one = (kind: "bgra" | "ink" | "dxt1" | "dxt5", size: number, data: number[]) => [
    ...pixels({ kind, width: size, height: size, data: new Uint8Array(data) }).slice(0, 8),
  ];
  expect(one("bgra", 1, [1, 2, 3, 4])).toEqual([3, 2, 1, 4]);
  expect(one("ink", 1, [0xf8])).toEqual([255, 255, 255, 136]);
  // red and blue as the two colours; the first dot takes the first, the second dot the one between
  expect(one("dxt1", 4, [0x00, 0xf8, 0x1f, 0x00, 0b1000, 0, 0, 0])).toEqual([255, 0, 0, 255, 170, 0, 85, 255]);
  // the smaller colour first: the fourth is see-through
  expect(one("dxt1", 4, [0x1f, 0x00, 0x00, 0xf8, 0b0011, 0, 0, 0])).toEqual([0, 0, 0, 0, 0, 0, 255, 255]);
  expect(one("dxt5", 4, [255, 0, 0b001000, 0, 0, 0, 0, 0, 0x00, 0xf8, 0, 0, 0, 0, 0, 0])).toEqual([255, 0, 0, 255, 255, 0, 0, 0]);
});
