/**
 * Blocks of 4x4 points as graphics cards read them: BC1 (DXT1), BC2 (DXT3), BC3 (DXT5). Written from the format's description.
 *
 * Each function unpacks the one block at `data[at]` into `out` (red, green, blue, alpha), with its top left point at
 * `out[outAt]` and `stride` bytes from one row of points to the next. All 16 points are written, so a picture whose sides
 * are not multiples of 4 needs room for them; unpack() takes care of that.
 */
export type Block = (data: Uint8Array, at: number, out: Uint8ClampedArray | Uint8Array, outAt: number, stride: number) => void;

const palette = new Uint8Array(16);
const alphas = new Uint8Array(8);

function colours(data: Uint8Array, at: number, out: Uint8ClampedArray | Uint8Array, outAt: number, stride: number, bc1: boolean) {
  const a = data[at]! | (data[at + 1]! << 8);
  const b = data[at + 2]! | (data[at + 3]! << 8);
  for (let i = 0, c = a; i < 8; i += 4, c = b) {
    // 5 and 6 bits to 8, rounded to the nearest
    palette[i] = ((c >> 11) * 527 + 23) >> 6;
    palette[i + 1] = (((c >> 5) & 63) * 259 + 33) >> 6;
    palette[i + 2] = ((c & 31) * 527 + 23) >> 6;
  }
  const three = bc1 && a <= b; // three colours and "nothing"
  for (let c = 0; c < 3; c++) {
    const p = palette[c]!;
    const q = palette[4 + c]!;
    palette[8 + c] = three ? (p + q) >> 1 : (2 * p + q) / 3;
    palette[12 + c] = three ? 0 : (p + 2 * q) / 3;
  }
  for (let y = 0; y < 4; y++) {
    const row = data[at + 4 + y]!;
    for (let x = 0; x < 4; x++) {
      const n = ((row >> (x * 2)) & 3) * 4;
      const to = outAt + y * stride + x * 4;
      out[to] = palette[n]!;
      out[to + 1] = palette[n + 1]!;
      out[to + 2] = palette[n + 2]!;
      if (bc1) out[to + 3] = three && n === 12 ? 0 : 255;
    }
  }
}

/** 8 bytes: colours, points either solid or not there. */
export const bc1: Block = (data, at, out, outAt, stride) => colours(data, at, out, outAt, stride, true);

/** 16 bytes: 16 steps of alpha, then colours. */
export const bc2: Block = (data, at, out, outAt, stride) => {
  colours(data, at + 8, out, outAt, stride, false);
  for (let i = 0; i < 16; i++) out[outAt + (i >> 2) * stride + (i & 3) * 4 + 3] = ((data[at + (i >> 1)]! >> ((i & 1) * 4)) & 15) * 17;
};

/** 16 bytes: smooth alpha, then colours. */
export const bc3: Block = (data, at, out, outAt, stride) => {
  colours(data, at + 8, out, outAt, stride, false);
  const a = (alphas[0] = data[at]!);
  const b = (alphas[1] = data[at + 1]!);
  if (a > b) for (let i = 1; i < 7; i++) alphas[i + 1] = ((7 - i) * a + i * b) / 7;
  else {
    for (let i = 1; i < 5; i++) alphas[i + 1] = ((5 - i) * a + i * b) / 5;
    alphas[6] = 0;
    alphas[7] = 255;
  }
  for (let half = 0; half < 2; half++) {
    const from = at + 2 + half * 3;
    const bits = data[from]! | (data[from + 1]! << 8) | (data[from + 2]! << 16);
    for (let i = 0; i < 8; i++) out[outAt + (half * 2 + (i >> 2)) * stride + (i & 3) * 4 + 3] = alphas[(bits >> (i * 3)) & 7]!;
  }
};
