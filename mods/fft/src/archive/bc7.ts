import { THREE, TWO } from "./partitions.ts";

/** One 4x4 block of a BC7 picture. After bcdec (MIT), see NOTICES.md. */
const COLOUR = [4, 6, 5, 7, 5, 7, 7, 5];
const ALPHA = [0, 0, 0, 0, 6, 8, 7, 5];
const PAIRS = [3, 2, 3, 2, 1, 1, 1, 2];
const INDEX = [3, 3, 2, 2, 2, 2, 4, 2];
/** Modes whose end colours get one more bit each. Mode 1 shares it within a pair. */
const EXTRA = [1, 1, 0, 1, 0, 0, 1, 1];
const WEIGHTS = [[], [], [0, 21, 43, 64], [0, 9, 18, 27, 37, 46, 55, 64], [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]];
const ONE = "3000000000000000";

/** Writes the block's points into `out` (RGBA, `width` points a row) at `to`. */
export function block(b: Uint8Array, from: number, out: Uint8ClampedArray, to: number, width: number) {
  let at = from * 8;
  const bits = (n: number) => {
    let value = 0;
    for (let i = 0; i < n; i++, at++) value |= ((b[at >> 3]! >> (at & 7)) & 1) << i;
    return value;
  };
  let mode = 0;
  while (mode < 8 && !bits(1)) mode++;
  if (mode === 8) return; /* not used by any picture: stays see-through */
  const pairs = PAIRS[mode]!;
  const set = pairs > 1 ? bits(mode ? 6 : 4) : 0;
  const shape = pairs === 1 ? ONE : (pairs === 2 ? TWO : THREE).slice(set * 16, set * 16 + 16);
  const turned = mode === 4 || mode === 5 ? bits(2) : 0;
  const swapped = mode === 4 && bits(1) === 1;

  const ends = Array.from({ length: pairs * 2 }, () => [0, 0, 0, 255]);
  for (let c = 0; c < 3; c++) for (const e of ends) e[c] = bits(COLOUR[mode]!);
  if (ALPHA[mode]) for (const e of ends) e[3] = bits(ALPHA[mode]!);
  const extra = EXTRA[mode]!;
  const shared = mode === 1 ? [bits(1), bits(1)] : undefined;
  ends.forEach((e, i) => {
    const bit = !extra ? 0 : shared ? shared[i >> 1]! : bits(1);
    for (let c = 0; c < (ALPHA[mode] ? 4 : 3); c++) {
      const n = (c < 3 ? COLOUR : ALPHA)[mode]! + extra;
      const v = (extra ? (e[c]! << 1) | bit : e[c]!) << (8 - n);
      e[c] = v | (v >> n);
    }
  });

  const size = INDEX[mode]!;
  const second = mode === 4 ? 3 : mode === 5 ? 2 : 0;
  const first = Array.from(shape, (s) => bits(s > "2" ? size - 1 : size));
  for (let i = 0; i < 16; i++) {
    const pair = Number(shape[i]) % 3;
    const [low, high] = [ends[pair * 2]!, ends[pair * 2 + 1]!];
    let colour = WEIGHTS[size]![first[i]!]!;
    let alpha = colour;
    if (second) {
      alpha = WEIGHTS[second]![bits(i ? second : second - 1)]!;
      if (swapped) [colour, alpha] = [alpha, colour];
    }
    const point = low.map((l, c) => {
      const w = c < 3 ? colour : alpha;
      return (l * (64 - w) + high[c]! * w + 32) >> 6;
    });
    if (turned) [point[3], point[turned - 1]] = [point[turned - 1]!, point[3]!];
    out.set(point, to + ((i >> 2) * width + (i & 3)) * 4);
  }
}
