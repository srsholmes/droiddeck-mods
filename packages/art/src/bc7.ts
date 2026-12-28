import type { Block } from "./bc.ts";
import { THREE, TWO } from "./bc7-shapes.ts";

/** BC7, 16 bytes a block. After bcdec by Sergii Kudlai (MIT, see ../licenses/bcdec-MIT.txt). */

/** By mode: bits of a colour, bits of alpha, pairs of end colours, bits of an index. */
const COLOUR = [4, 6, 5, 7, 5, 7, 7, 5];
const ALPHA = [0, 0, 0, 0, 6, 8, 7, 5];
const PAIRS = [3, 2, 3, 2, 1, 1, 1, 2];
const INDEX = [3, 3, 2, 2, 2, 2, 4, 2];
/** Modes whose end colours get one more bit each. Mode 1 shares it within a pair. */
const EXTRA = [1, 1, 0, 1, 0, 0, 1, 1];
const WEIGHTS = [[], [], [0, 21, 43, 64], [0, 9, 18, 27, 37, 46, 55, 64], [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]].map((w) =>
  Uint8Array.from(w),
);

const digits = (text: string) => Uint8Array.from(text, Number);
const SHAPES = [digits("3000000000000000"), digits(TWO), digits(THREE)];

/* one block at a time, so these are made once */
const words = new Uint32Array(4);
const ends = new Uint8Array(24); // up to three pairs of red, green, blue, alpha
const first = new Uint8Array(16);
let bit = 0;

/** The next `n` bits, 1 to 8. */
function take(n: number): number {
  const word = bit >> 5;
  const from = bit & 31;
  bit += n;
  let value = words[word]! >>> from;
  if (from + n > 32) value |= words[word + 1]! << (32 - from);
  return value & ((1 << n) - 1);
}

export const bc7: Block = (data, at, out, outAt, stride) => {
  let mode = 0;
  while (mode < 8 && !(data[at]! & (1 << mode))) mode++;
  if (mode === 8) {
    /* not used by any picture: see-through */
    for (let y = 0; y < 4; y++) out.fill(0, outAt + y * stride, outAt + y * stride + 16);
    return;
  }
  for (let i = 0; i < 4; i++) words[i] = data[at + i * 4]! | (data[at + i * 4 + 1]! << 8) | (data[at + i * 4 + 2]! << 16) | (data[at + i * 4 + 3]! << 24);
  bit = mode + 1;

  const pairs = PAIRS[mode]!;
  const shape = SHAPES[pairs - 1]!;
  const row = pairs > 1 ? take(mode ? 6 : 4) * 16 : 0;
  const turned = mode === 4 || mode === 5 ? take(2) : 0;
  const swapped = mode === 4 && take(1) === 1;

  const count = pairs * 2;
  const extra = EXTRA[mode]!;
  const alpha = ALPHA[mode]!;
  for (let c = 0; c < 3; c++) for (let e = 0; e < count; e++) ends[e * 4 + c] = take(COLOUR[mode]!);
  for (let e = 0; e < count; e++) ends[e * 4 + 3] = alpha ? take(alpha) : 255;
  const shared = mode === 1 ? take(1) | (take(1) << 1) : 0;
  for (let e = 0; e < count; e++) {
    const low = !extra ? 0 : mode === 1 ? (shared >> (e >> 1)) & 1 : take(1);
    for (let c = 0; c < (alpha ? 4 : 3); c++) {
      const n = (c < 3 ? COLOUR[mode]! : alpha) + extra;
      const v = (extra ? (ends[e * 4 + c]! << 1) | low : ends[e * 4 + c]!) << (8 - n);
      ends[e * 4 + c] = v | (v >> n);
    }
  }

  const size = INDEX[mode]!;
  const second = mode === 4 ? 3 : mode === 5 ? 2 : 0;
  for (let i = 0; i < 16; i++) first[i] = take(shape[row + i]! > 2 ? size - 1 : size);
  const weights = WEIGHTS[size]!;
  for (let i = 0; i < 16; i++) {
    const low = (shape[row + i]! % 3) * 8;
    let wc = weights[first[i]!]!;
    let wa = wc;
    if (second) {
      wa = WEIGHTS[second]![take(i ? second : second - 1)]!;
      if (swapped) [wc, wa] = [wa, wc];
    }
    const to = outAt + (i >> 2) * stride + (i & 3) * 4;
    out[to] = (ends[low]! * (64 - wc) + ends[low + 4]! * wc + 32) >> 6;
    out[to + 1] = (ends[low + 1]! * (64 - wc) + ends[low + 5]! * wc + 32) >> 6;
    out[to + 2] = (ends[low + 2]! * (64 - wc) + ends[low + 6]! * wc + 32) >> 6;
    out[to + 3] = (ends[low + 3]! * (64 - wa) + ends[low + 7]! * wa + 32) >> 6;
    if (turned) {
      const kept = out[to + 3]!;
      out[to + 3] = out[to + turned - 1]!;
      out[to + turned - 1] = kept;
    }
  }
};
