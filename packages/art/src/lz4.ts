/** Unpacks one raw LZ4 block of a known size. Throws when the data does not fit it. */
export function lz4(input: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size);
  const got = run(input, out, false);
  if (got !== size) throw new Error(`LZ4: got ${got} of ${size} bytes`);
  return out;
}

/**
 * Unpacks one raw LZ4 block into a buffer that is used again and again. Returns how many bytes it held; stops early when
 * `out` is full. Cut off or damaged data throws.
 */
export const lz4Into = (input: Uint8Array, out: Uint8Array): number => run(input, out, true);

/* Never reads or writes outside the two buffers: a wrong length ends in an error. */
function run(input: Uint8Array, out: Uint8Array, mayStop: boolean): number {
  const end = input.length;
  const size = out.length;
  let i = 0;
  let o = 0;
  while (i < end) {
    const token = input[i++]!;
    let n = token >> 4;
    if (n === 15)
      for (let b = 255; b === 255; n += b) {
        if (i >= end) throw new Error("LZ4: cut off");
        b = input[i++]!;
      }
    if (i + n > end) throw new Error("LZ4: cut off");
    if (o + n > size) {
      if (!mayStop) throw new Error("LZ4: more data than expected");
      n = size - o;
    }
    if (n > 32) {
      out.set(input.subarray(i, i + n), o);
      i += n;
      o += n;
    } else for (const stop = o + n; o < stop;) out[o++] = input[i++]!;
    if (i >= end || (mayStop && o === size)) break;
    if (i + 2 > end) throw new Error("LZ4: cut off");
    const back = input[i]! | (input[i + 1]! << 8);
    i += 2;
    n = token & 15;
    if (n === 15)
      for (let b = 255; b === 255; n += b) {
        if (i >= end) throw new Error("LZ4: cut off");
        b = input[i++]!;
      }
    n += 4;
    if (back === 0 || back > o) throw new Error("LZ4: points before the start");
    if (o + n > size) {
      if (!mayStop) throw new Error("LZ4: more data than expected");
      n = size - o;
    }
    if (n > 32 && back >= n) {
      out.copyWithin(o, o - back, o - back + n);
      o += n;
    } else for (const stop = o + n; o < stop; o++) out[o] = out[o - back]!;
    if (mayStop && o === size) break;
  }
  return o;
}
