import { bc1, bc2, bc3, type Block } from "./bc.ts";
import { bc7 } from "./bc7.ts";

const FORMATS = { bc1: { block: bc1, size: 8 }, bc2: { block: bc2, size: 16 }, bc3: { block: bc3, size: 16 }, bc7: { block: bc7, size: 16 } } satisfies Record<
  string,
  { block: Block; size: number }
>;
export type Format = keyof typeof FORMATS;

export interface Packed {
  format: Format;
  /** Starts with the picture's first block. May be longer than the picture. */
  data: Uint8Array;
  width: number;
  height: number;
  /** Bytes from one row of blocks to the next, when the file fills them up. */
  pitch?: number;
}
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The points of a picture, or of a part of it, in the order they are stored: red, green, blue, alpha.
 * Only the blocks the part touches are unpacked. Throws when the part or the data does not fit.
 */
export function unpack(
  { format, data, width, height, pitch }: Packed,
  { x, y, width: w, height: h }: Region = { x: 0, y: 0, width, height },
): Uint8ClampedArray<ArrayBuffer> {
  const { block, size } = FORMATS[format];
  const row = pitch ?? Math.ceil(width / 4) * size;
  if (!(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height)) throw new Error("the part lies outside the picture");
  const [left, right, top, bottom] = [x >> 2, (x + w - 1) >> 2, y >> 2, (y + h - 1) >> 2];
  if (bottom * row + (right + 1) * size > data.length) throw new Error("the picture is cut off");
  const out = new Uint8ClampedArray(w * h * 4);
  const one = new Uint8Array(64);
  for (let by = top; by <= bottom; by++)
    for (let bx = left; bx <= right; bx++) {
      const [px, py] = [bx * 4 - x, by * 4 - y];
      const from = by * row + bx * size;
      if (px >= 0 && py >= 0 && px + 4 <= w && py + 4 <= h) {
        block(data, from, out, (py * w + px) * 4, w * 4);
        continue;
      }
      block(data, from, one, 0, 16);
      for (let v = Math.max(0, -py); v < 4 && py + v < h; v++)
        for (let u = Math.max(0, -px); u < 4 && px + u < w; u++) {
          const to = ((py + v) * w + px + u) * 4;
          for (let c = 0; c < 4; c++) out[to + c] = one[(v * 4 + u) * 4 + c]!;
        }
    }
  return out;
}
