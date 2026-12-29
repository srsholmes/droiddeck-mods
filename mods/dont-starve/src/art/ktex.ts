import { unpack } from "@mods/art";

/**
 * The game's textures: "KTEX", a header word, one record per size, then DXT blocks.
 * Rows are stored bottom first and colours are already multiplied by their transparency; `readRegion` undoes both.
 */
export interface Texture {
  width: number;
  height: number;
  /** DXT1 has 8 bytes per 4x4 block, DXT5 16. */
  blockSize: 8 | 16;
  data: Uint8Array;
}

export function openTexture(file: Uint8Array): Texture {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file.byteLength < 18 || view.getUint32(0) !== 0x4b544558) throw new Error("not a KTEX file");
  const spec = view.getUint32(4, true);
  const format = (spec >> 4) & 31;
  const mips = (spec >> 13) & 31;
  if (format !== 0 && format !== 2) throw new Error(`texture format ${format} is not supported`);
  const width = view.getUint16(8, true);
  const height = view.getUint16(10, true);
  const size = view.getUint32(14, true);
  const from = 8 + 10 * mips;
  if (from + size > file.byteLength) throw new Error("texture is cut short");
  return { width, height, blockSize: format === 0 ? 8 : 16, data: file.subarray(from, from + size) };
}

/** Pixels of one rectangle, top row first, ready for ImageData. Only the blocks it touches are decoded. */
export function readRegion({ width, height, blockSize, data }: Texture, x: number, y: number, w: number, h: number) {
  const stored = unpack({ format: blockSize === 8 ? "bc1" : "bc3", data, width, height }, { x, y: height - y - h, width: w, height: h });
  const out = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    let from = (h - 1 - row) * w * 4;
    for (let to = row * w * 4; to < (row + 1) * w * 4; to += 4, from += 4) {
      const alpha = stored[from + 3]!;
      if (!alpha) continue;
      for (let c = 0; c < 3; c++) out[to + c] = (stored[from + c]! * 255) / alpha;
      out[to + 3] = alpha;
    }
  }
  return out;
}
