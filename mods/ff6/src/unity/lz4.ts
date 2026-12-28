/** Unpacks one raw LZ4 block. Throws when the data does not fit; never reads or writes outside its buffers. */
export function lz4(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let i = 0;
  let o = 0;
  const more = (n: number) => {
    if (n < 15) return n;
    for (;;) {
      if (i >= src.length) throw new Error("LZ4: cut off");
      const b = src[i++]!;
      n += b;
      if (b !== 255) return n;
    }
  };
  while (i < src.length) {
    const token = src[i++]!;
    const literals = more(token >> 4);
    if (i + literals > src.length || o + literals > size) throw new Error("LZ4: literals out of range");
    out.set(src.subarray(i, i + literals), o);
    i += literals;
    o += literals;
    if (i >= src.length) break;
    if (i + 2 > src.length) throw new Error("LZ4: cut off");
    const back = src[i]! | (src[i + 1]! << 8);
    i += 2;
    const length = more(token & 15) + 4;
    if (back === 0 || back > o || o + length > size) throw new Error("LZ4: match out of range");
    for (const end = o + length; o < end; o++) out[o] = out[o - back]!;
  }
  if (o !== size) throw new Error(`LZ4: got ${o} of ${size} bytes`);
  return out;
}
