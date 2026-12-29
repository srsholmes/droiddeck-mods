import { expect, test } from "vitest";
import { readPicture } from "./xnb.ts";

const bytes = (...parts: (number | string | number[])[]) =>
  parts.flatMap((p) =>
    typeof p === "string" ? [...new TextEncoder().encode(p)] : Array.isArray(p) ? p : [p & 255, (p >> 8) & 255, (p >> 16) & 255, (p >>> 24) & 255],
  );

const READER = "Microsoft.Xna.Framework.Content.Texture2DReader";
/** One 2x1 picture, our own: a solid pixel and a half see-through one. */
const content = (format = 0) => bytes([1, READER.length], READER, 0, [0, 1], format, 2, 1, 1, 8, [10, 20, 30, 255], [64, 32, 0, 128]);
const file = (body: number[], flags = 0, unpacked?: number) => {
  const size = unpacked === undefined ? [] : bytes(unpacked);
  return new Uint8Array(bytes("XNBw", [5, flags], 10 + size.length + body.length, size, body)).buffer;
};

test("a plain picture, with colour no longer multiplied by alpha", () => {
  const p = readPicture(file(content()));
  expect([p.width, p.height]).toEqual([2, 1]);
  expect([...p.rgba]).toEqual([10, 20, 30, 255, 128, 64, 0, 128]);
});

/** LZX can also store bytes as they are; this writes such a block, so the test needs no packer and no game file. */
function stored(body: number[]): number[] {
  const size = body.length;
  // 1 bit: no E8 step; 3 bits: block kind 3 (stored); 24 bits: size. Then up to 16 bits of padding, three offsets, the bytes.
  const bits = `0011${size.toString(2).padStart(24, "0")}`.padEnd(32, "0");
  const words = [bits.slice(0, 16), bits.slice(16)].flatMap((w) => [parseInt(w, 2) & 255, parseInt(w, 2) >> 8]);
  const block = [...words, ...bytes(1, 1, 1), ...body, ...(size % 2 ? [0] : [])];
  return [0xff, size >> 8, size & 255, block.length >> 8, block.length & 255, ...block];
}

test("a packed picture", () => {
  const body = content();
  const p = readPicture(file(stored(body), 0x80, body.length));
  expect([...p.rgba]).toEqual([10, 20, 30, 255, 128, 64, 0, 128]);
});

test("anything else is refused, not guessed", () => {
  expect(() => readPicture(new Uint8Array([1, 2, 3]).buffer)).toThrow("not an XNB");
  expect(() => readPicture(file(content(5)))).toThrow("format 5");
  expect(() => readPicture(file(content(), 0x40))).toThrow("PC game");
  expect(() => readPicture(file(content().slice(0, 60)))).toThrow();
});
