import { crc32 } from "node:zlib";
import { expect, test } from "vitest";
import { bc1, bc2, bc3, bc7, lz4, lz4Into, unpack, type Block } from "./index.ts";

const points = (block: Block, bytes: number[]) => {
  const out = new Uint8ClampedArray(64);
  block(Uint8Array.from(bytes), 0, out, 0, 16);
  return Array.from({ length: 16 }, (_, i) => [...out.subarray(i * 4, i * 4 + 4)]);
};
/** Bytes that look random and are the same every time. */
function noise(length: number, seed = 1): Uint8Array {
  let s = seed;
  return Uint8Array.from({ length }, () => ((s ^= s << 13), (s ^= s >>> 17), (s ^= s << 5), s >>> 24));
}

test("BC1: two colours and two between them, or one between and nothing", () => {
  const red = [0x00, 0xf8];
  const blue = [0x1f, 0x00];
  const rows = [0b11100100, 0, 0, 0]; // the first row uses all four
  expect(points(bc1, [...red, ...blue, ...rows]).slice(0, 4)).toEqual([[255, 0, 0, 255], [0, 0, 255, 255], [170, 0, 85, 255], [85, 0, 170, 255]]); // prettier-ignore
  expect(points(bc1, [...blue, ...red, ...rows]).slice(0, 4)).toEqual([[0, 0, 255, 255], [255, 0, 0, 255], [127, 0, 127, 255], [0, 0, 0, 0]]); // prettier-ignore
});

test("BC2 and BC3: alpha beside the colours, which always have two between them", () => {
  const colours = [0x1f, 0x00, 0x00, 0xf8, 0b11100100, 0, 0, 0];
  const hard = points(bc2, [0x10, 0xf8, 0, 0, 0, 0, 0, 0, ...colours]);
  expect(hard.slice(0, 5).map((p) => p[3])).toEqual([0, 17, 136, 255, 0]);
  expect(hard[3]).toEqual([170, 0, 85, 255]);
  // indexes 0 to 7 in the first eight points, 7 in the last
  const bits = [0x88, 0xc6, 0xfa, 0, 0, 0xe0];
  expect(points(bc3, [140, 0, ...bits, ...colours]).map((p) => p[3])).toEqual([140, 0, 120, 100, 80, 60, 40, 20, 140, 140, 140, 140, 140, 140, 140, 20]);
  expect(points(bc3, [0, 100, ...bits, ...colours]).map((p) => p[3])).toEqual([0, 100, 20, 40, 60, 80, 0, 255, 0, 0, 0, 0, 0, 0, 0, 255]);
});

test("BC7: every mode gives the points bcdec gives", () => {
  let s = 1;
  const next = () => ((s ^= s << 13), (s ^= s >>> 17), (s ^= s << 5), s >>> 24);
  [0xc7c33b09, 0xcd19782b, 0x6db35614, 0x7cbeae46, 0x085b212a, 0x587bf82b, 0xacfb79b1, 0x526435b1].forEach((crc, mode) => {
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      const b = Uint8Array.from({ length: 16 }, next);
      b[0] = (b[0]! << (mode + 1)) | (1 << mode);
      const out = new Uint8Array(64);
      bc7(b, 0, out, 0, 16);
      sum = crc32(out, sum);
    }
    expect(sum, `mode ${mode}`).toBe(crc);
  });
  const old = new Uint8Array(64).fill(9);
  bc7(new Uint8Array(16), 0, old, 0, 16);
  expect(old).toEqual(new Uint8Array(64)); // no mode at all
});

test("a part of a picture is the same as that part of the whole, whatever its corners", () => {
  for (const format of ["bc1", "bc2", "bc3", "bc7"] as const) {
    const [width, height] = [18, 13]; // 5 by 4 blocks, the last ones only partly used
    const picture = { format, data: noise(5 * 4 * 16), width, height };
    const whole = unpack(picture);
    expect(whole).toHaveLength(width * height * 4);
    for (const [x, y, w, h] of [
      [0, 0, 4, 4],
      [3, 2, 9, 7],
      [5, 5, 1, 1],
      [16, 12, 2, 1],
      [4, 4, 8, 8],
    ] as const) {
      const part = unpack(picture, { x, y, width: w, height: h });
      for (let row = 0; row < h; row++)
        expect(part.subarray(row * w * 4, (row + 1) * w * 4)).toEqual(whole.subarray(((y + row) * width + x) * 4, ((y + row) * width + x + w) * 4));
    }
  }
});

test("rows of blocks may be padded; what does not fit throws", () => {
  const tight = noise(2 * 2 * 8);
  const padded = new Uint8Array(24 + 16);
  padded.set(tight.subarray(0, 16));
  padded.set(tight.subarray(16), 24);
  const size = { format: "bc1", width: 8, height: 8 } as const;
  expect(unpack({ ...size, data: padded, pitch: 24 })).toEqual(unpack({ ...size, data: tight }));
  expect(() => unpack({ ...size, data: tight.subarray(1) })).toThrow("cut off");
  expect(() => unpack({ ...size, data: tight }, { x: 4, y: 0, width: 5, height: 1 })).toThrow("outside");
  expect(() => unpack({ ...size, data: tight }, { x: 0, y: 0, width: 0, height: 1 })).toThrow("outside");
});

const text = (b: Uint8Array) => new TextDecoder().decode(b);
/** "abc", then nine letters from three back, then "!". */
const PACKED = Uint8Array.from([0x35, 97, 98, 99, 3, 0, 0x10, 33]);

test("LZ4: literals, and matches that run into themselves", () => {
  expect(text(lz4(PACKED, 13))).toBe("abcabcabcabc!");
  const long = noise(300);
  expect(lz4(Uint8Array.from([0xf0, 255, 30, ...long]), 300)).toEqual(long);
  const all = lz4(Uint8Array.from([0x1f, 7, 1, 0, 255, 0, 0x10, 8]), 1 + 4 + 15 + 255 + 1);
  expect([...new Set(all.subarray(0, -1)), all.at(-1)]).toEqual([7, 8]);
});

test("LZ4: a wrong size or damage throws and never hangs", () => {
  expect(() => lz4(PACKED, 14)).toThrow("13 of 14");
  expect(() => lz4(PACKED, 12)).toThrow("more data");
  expect(() => lz4(PACKED.subarray(0, 3), 13)).toThrow("cut off");
  expect(() => lz4(Uint8Array.from([0x10, 97, 2, 0, 0, 0]), 9)).toThrow("before the start");
  expect(() => lz4(Uint8Array.from([0xf0, 255, 255]), 9)).toThrow("cut off");
});

test("LZ4 into a buffer that is used again: tells how much it held, stops when it is full", () => {
  const out = new Uint8Array(40).fill(46);
  expect(lz4Into(PACKED, out)).toBe(13);
  expect(text(out.subarray(0, 15))).toBe("abcabcabcabc!..");
  const short = new Uint8Array(7);
  expect(lz4Into(PACKED, short)).toBe(7);
  expect(text(short)).toBe("abcabca");
  expect(() => lz4Into(PACKED.subarray(0, 5), out)).toThrow("cut off");
});
