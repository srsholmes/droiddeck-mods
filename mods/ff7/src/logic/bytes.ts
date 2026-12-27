/** Little-endian reads that throw a RangeError past the end, so a broken file ends in one catch and not in nonsense. */
export class Bytes {
  readonly view: DataView;
  constructor(readonly raw: Uint8Array) {
    this.view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  get length() {
    return this.raw.length;
  }
  u8 = (at: number) => this.view.getUint8(at);
  u16 = (at: number) => this.view.getUint16(at, true);
  s16 = (at: number) => this.view.getInt16(at, true);
  u32 = (at: number) => this.view.getUint32(at, true);
  s32 = (at: number) => this.view.getInt32(at, true);
  slice(at: number, length: number): Bytes {
    if (at < 0 || length < 0 || at + length > this.raw.length) throw new RangeError("past the end of the file");
    return new Bytes(this.raw.subarray(at, at + length));
  }
  /** Plain ASCII up to a zero. */
  ascii(at: number, max: number): string {
    let s = "";
    for (let i = at; i < at + max && i < this.raw.length && this.raw[i]; i++) s += String.fromCharCode(this.raw[i]!);
    return s;
  }
  indexOf(text: string, from = 0): number {
    const want = [...text].map((c) => c.charCodeAt(0));
    for (let i = from; i + want.length <= this.raw.length; i++) if (want.every((c, k) => this.raw[i + k] === c)) return i;
    return -1;
  }
}

export function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** FF7's LZS: a length, then flag bytes with literals and references into a 4 KB window. */
export function unpackLzs(b: Bytes): Bytes {
  const end = Math.min(b.length, 4 + b.u32(0));
  let out = new Uint8Array(end * 3);
  let n = 0;
  const push = (v: number) => {
    if (n === out.length) {
      const bigger = new Uint8Array(out.length * 2 + 16);
      bigger.set(out);
      out = bigger;
    }
    out[n++] = v;
  };
  for (let i = 4; i < end; ) {
    const flags = b.u8(i++);
    for (let k = 0; k < 8 && i < end; k++) {
      if ((flags >> k) & 1) push(b.u8(i++));
      else {
        if (i + 1 >= end) return new Bytes(out.subarray(0, n));
        const lo = b.u8(i++);
        const hi = b.u8(i++);
        const from = n - ((n - 18 - (lo | ((hi & 0xf0) << 4))) & 0xfff);
        for (let j = 0; j < (hi & 15) + 3; j++) push(from + j >= 0 ? out[from + j]! : 0);
      }
    }
  }
  return new Bytes(out.subarray(0, n));
}
