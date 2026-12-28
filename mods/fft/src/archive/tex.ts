import { block } from "./bc7.ts";
import { Bytes, need } from "./bytes.ts";
import { gunpack } from "./gdeflate.ts";

export interface Picture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}
/** Every portrait sheet is alike: the painted portrait is this part of it, the rest are its small versions. */
const SHEET = { width: 520, height: 388 };
const FACE = { x: 391, y: 1, width: 128, height: 192 };

/** The painted portrait of a wldface texture. Only the tiles and blocks it lies in are unpacked. */
export function readFace(file: Uint8Array): Picture {
  const b = new Bytes(file);
  need(b.u16(0x32) === SHEET.width && b.u16(0x34) === SHEET.height, "it is not a portrait");
  const [at, size] = [b.u32(0x48), b.u32(0x50)];
  /* rows of blocks begin at multiples of 256 bytes; the last one is not filled up */
  const pitch = Math.ceil(((SHEET.width / 4) * 16) / 256) * 256;
  const [left, top] = [FACE.x >> 2, FACE.y >> 2];
  const [right, bottom] = [Math.ceil((FACE.x + FACE.width) / 4), Math.ceil((FACE.y + FACE.height) / 4)];
  const raw = gunpack(b.slice(at, b.size - at), size, bottom * pitch);
  need(raw.length >= bottom * pitch, "the portrait is cut off");
  const width = (right - left) * 4;
  const all = new Uint8ClampedArray(width * (bottom - top) * 4 * 4);
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) block(raw, y * pitch + x * 16, all, ((y - top) * 4 * width + (x - left) * 4) * 4, width);
  const rgba = new Uint8ClampedArray(FACE.width * FACE.height * 4);
  for (let y = 0; y < FACE.height; y++) {
    const from = ((y + FACE.y - top * 4) * width + FACE.x - left * 4) * 4;
    rgba.set(all.subarray(from, from + FACE.width * 4), y * FACE.width * 4);
  }
  return { width: FACE.width, height: FACE.height, rgba };
}
