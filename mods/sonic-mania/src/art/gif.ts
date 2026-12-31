import { Reader } from "./reader.ts";

/** A picture as the game uses it: numbers of colours, not colours, since the act may bring its own. */
export interface Sheet {
  width: number;
  height: number;
  /** 256 colours, three bytes each. */
  palette: Uint8Array;
  pixels: Uint8Array;
}

/** The first picture of a GIF. */
export function readGif(data: Uint8Array): Sheet {
  const r = new Reader(data);
  r.expect("GIF");
  r.bytes(3);
  const [width, height, flags] = [r.u16(), r.u16(), r.u8()];
  r.bytes(2);
  const palette = new Uint8Array(768);
  if (flags & 0x80) palette.set(r.bytes(3 << ((flags & 7) + 1)));
  for (;;) {
    const kind = r.u8();
    if (kind === 0x21) {
      r.u8();
      for (let n = r.u8(); n; n = r.u8()) r.bytes(n);
    } else if (kind === 0x2c) break;
    else throw new Error("no picture in the GIF");
  }
  r.bytes(4);
  const [w, h, more] = [r.u16(), r.u16(), r.u8()];
  if (w !== width || h !== height || width * height > 1 << 24) throw new Error("a GIF of another kind");
  if (more & 0x80) palette.set(r.bytes(3 << ((more & 7) + 1)));
  const bits = r.u8();
  const chunks: Uint8Array[] = [];
  for (let n = r.u8(); n; n = r.u8()) chunks.push(r.bytes(n));
  const pixels = unpack(chunks, bits, width * height);
  return { width, height, palette, pixels: more & 0x40 ? woven(pixels, width, height) : pixels };
}

/** The GIF kind of LZW: codes of growing length, each a run seen before plus one more point. */
function unpack(chunks: readonly Uint8Array[], bits: number, size: number): Uint8Array {
  if (bits < 1 || bits > 8) throw new Error("a GIF of another kind");
  const out = new Uint8Array(size);
  const [clear, end] = [1 << bits, (1 << bits) + 1];
  const [before, last, length] = [new Uint16Array(4096), new Uint8Array(4096), new Uint16Array(4096)];
  for (let i = 0; i < clear; i++) [last[i], length[i]] = [i, 1];
  let [next, wide, was, at, hold, held] = [end + 1, bits + 1, -1, 0, 0, 0];
  for (const chunk of chunks)
    for (const byte of chunk) {
      hold |= byte << held;
      held += 8;
      while (held >= wide) {
        const code = hold & ((1 << wide) - 1);
        hold >>>= wide;
        held -= wide;
        if (code === end) {
          if (at < size) throw new Error("a GIF that ends too early");
          return out;
        }
        if (code === clear) {
          [next, wide, was] = [end + 1, bits + 1, -1];
          continue;
        }
        if (code > next || (code === next && was < 0)) throw new Error("a damaged GIF");
        const run = code === next ? was : code;
        const n = length[run]!;
        let c = run;
        for (let i = at + n - 1; i >= at; i--) {
          if (i < size) out[i] = last[c]!;
          if (i > at) c = before[c]!;
        }
        const first = last[c]!;
        at += n;
        if (code === next && at < size) out[at] = first;
        if (code === next) at++;
        if (was >= 0 && next < 4096) {
          [before[next], last[next], length[next]] = [was, first, length[was]! + 1];
          next++;
          if (next === 1 << wide && wide < 12) wide++;
        }
        was = code;
        if (at >= size) return out;
      }
    }
  throw new Error("a GIF that ends too early");
}

/** Rows stored in four passes, back in their order. */
function woven(pixels: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(pixels.length);
  let from = 0;
  for (const [start, step] of [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2],
  ] as const)
    for (let y = start; y < height; y += step, from += width) out.set(pixels.subarray(from, from + width), y * width);
  return out;
}
