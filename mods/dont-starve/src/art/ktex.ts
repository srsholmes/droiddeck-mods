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
  const out = new Uint8ClampedArray(w * h * 4);
  const across = Math.ceil(width / 4);
  const top = height - y - h; // the same rectangle in stored rows
  const colours = new Uint8Array(12);
  const alphas = new Uint8Array(8);
  for (let by = top >> 2; by <= (top + h - 1) >> 2; by++) {
    for (let bx = x >> 2; bx <= (x + w - 1) >> 2; bx++) {
      const at = (by * across + bx) * blockSize;
      const colour = blockSize === 16 ? at + 8 : at;
      if (blockSize === 16) readAlphas(data, at, alphas);
      const cut = readColours(data, colour, colours, blockSize === 8);
      for (let row = 0; row < 4; row++) {
        const oy = height - 1 - (by * 4 + row) - y;
        if (oy < 0 || oy >= h) continue;
        const bits = data[colour + 4 + row]!;
        for (let col = 0; col < 4; col++) {
          const ox = bx * 4 + col - x;
          if (ox < 0 || ox >= w) continue;
          const pick = (bits >> (col * 2)) & 3;
          let alpha = 255;
          if (blockSize === 16) {
            const n = (row * 4 + col) * 3;
            const byte = at + 2 + (n >> 3);
            alpha = alphas[((data[byte]! | ((n >> 3 < 5 ? data[byte + 1]! : 0) << 8)) >> (n & 7)) & 7]!;
          } else if (cut && pick === 3) alpha = 0;
          if (!alpha) continue;
          const o = (oy * w + ox) * 4;
          for (let c = 0; c < 3; c++) out[o + c] = (colours[pick * 3 + c]! * 255) / alpha;
          out[o + 3] = alpha;
        }
      }
    }
  }
  return out;
}

function readAlphas(data: Uint8Array, at: number, out: Uint8Array) {
  const a = (out[0] = data[at]!);
  const b = (out[1] = data[at + 1]!);
  const steps = a > b ? 7 : 5;
  for (let i = 1; i < steps; i++) out[i + 1] = ((steps - i) * a + i * b) / steps;
  if (steps === 5) {
    out[6] = 0;
    out[7] = 255;
  }
}

/** Fills the four colours of a block. True when the fourth means "transparent" (DXT1 only). */
function readColours(data: Uint8Array, at: number, out: Uint8Array, dxt1: boolean): boolean {
  const first = data[at]! | (data[at + 1]! << 8);
  const second = data[at + 2]! | (data[at + 3]! << 8);
  [first, second].forEach((c, i) => {
    out[i * 3] = (((c >> 11) & 31) * 255) / 31;
    out[i * 3 + 1] = (((c >> 5) & 63) * 255) / 63;
    out[i * 3 + 2] = ((c & 31) * 255) / 31;
  });
  const cut = dxt1 && first <= second;
  for (let c = 0; c < 3; c++) {
    out[6 + c] = cut ? (out[c]! + out[3 + c]!) / 2 : (2 * out[c]! + out[3 + c]!) / 3;
    out[9 + c] = cut ? 0 : (out[c]! + 2 * out[3 + c]!) / 3;
  }
  return cut;
}
