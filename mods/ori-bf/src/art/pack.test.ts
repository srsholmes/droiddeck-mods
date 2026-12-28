import { expect, test } from "vitest";
import { decodeRows, type Picture, readPack } from "./pack.ts";

/** A file as game-src/core/PictureFile.cs writes it. */
function pack(name: string, width: number, height: number, format: number, data: number[]) {
  const file = new Uint8Array(24 + 64 + data.length);
  const view = new DataView(file.buffer);
  file.set(new TextEncoder().encode("ORIPICT1"));
  view.setUint32(12, 1, true);
  view.setUint32(16, file.length, true);
  file.set(new TextEncoder().encode(name), 24);
  view.setUint16(64, width, true);
  view.setUint16(66, height, true);
  view.setUint32(68, format, true);
  view.setUint32(72, 88, true);
  view.setUint32(76, data.length, true);
  file.set(data, 88);
  return file.buffer;
}

const RED = [0x00, 0xf8];
const BLUE = [0x1f, 0x00];

test("reads what the game part writes, and nothing unfinished", () => {
  const file = pack("Icon", 4, 4, 10, [...RED, ...BLUE, 0, 0, 0, 0]);
  expect(readPack(file).get("Icon")).toMatchObject({ width: 4, height: 4, format: 10 });
  expect(() => readPack(new ArrayBuffer(0))).toThrow();
  expect(() => readPack(new ArrayBuffer(500))).toThrow();
  expect(() => readPack(file.slice(0, -1))).toThrow();
});

test("DXT1: first row in the file is the lowest on the picture", () => {
  // Two blocks on top of each other: red below, blue above; within the lower one the first row is blue.
  const p: Picture = {
    name: "",
    width: 4,
    height: 8,
    format: 10,
    data: new Uint8Array([...RED, ...BLUE, 0x55, 0, 0, 0, ...RED, ...BLUE, 0x55, 0x55, 0x55, 0x55]),
  };
  const all = decodeRows(p, 0, 8);
  const at = (x: number, y: number) => [...all.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4)];
  expect(at(0, 0)).toEqual([0, 0, 255, 255]);
  expect(at(0, 4)).toEqual([255, 0, 0, 255]);
  expect(at(3, 7)).toEqual([0, 0, 255, 255]);
  expect(decodeRows(p, 4, 4)).toEqual(all.slice(4 * 4 * 4)); // strips are the same as the whole
});

test("ARGB: alpha first in the file, lowest row first", () => {
  const p: Picture = { name: "", width: 1, height: 2, format: 5, data: new Uint8Array([255, 1, 2, 3, 128, 4, 5, 6]) };
  expect([...decodeRows(p, 0, 2)]).toEqual([4, 5, 6, 128, 1, 2, 3, 255]);
});

test("DXT5: see-through steps", () => {
  // Alpha 255 to 0 in eight steps; the first eight pixels take steps 0 to 7.
  const steps = [0, 1, 2, 3, 4, 5, 6, 7].reduce((bits, step, i) => bits | (step << (i * 3)), 0);
  const p: Picture = {
    name: "",
    width: 4,
    height: 4,
    format: 12,
    data: new Uint8Array([255, 0, steps & 255, (steps >> 8) & 255, (steps >> 16) & 255, 0, 0, 0, ...RED, ...RED, 0, 0, 0, 0]),
  };
  const all = decodeRows(p, 0, 4);
  const alpha = (x: number, y: number) => all[(y * 4 + x) * 4 + 3];
  expect([alpha(0, 3), alpha(1, 3), alpha(2, 3), alpha(3, 2)]).toEqual([255, 0, 218, 36]);
  expect(alpha(0, 0)).toBe(255);
});
