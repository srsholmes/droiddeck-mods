/** Little-endian reads that fail loudly: a damaged archive must stop here, not give nonsense. */
export class Broken extends Error {}

export function need(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Broken(what);
}

export class Bytes {
  readonly view: DataView;
  constructor(readonly all: Uint8Array) {
    this.view = new DataView(all.buffer, all.byteOffset, all.byteLength);
  }
  get size() {
    return this.all.length;
  }
  private at(from: number, n: number) {
    need(from >= 0 && from + n <= this.all.length, "it ends too early");
    return from;
  }
  u8 = (o: number) => this.view.getUint8(this.at(o, 1));
  u16 = (o: number) => this.view.getUint16(this.at(o, 2), true);
  u32 = (o: number) => this.view.getUint32(this.at(o, 4), true);
  i32 = (o: number) => this.view.getInt32(this.at(o, 4), true);
  /** Offsets of 64 bits: no file here comes near 2^53. */
  u64(o: number) {
    const n = this.u32(o) + this.u32(o + 4) * 2 ** 32;
    need(Number.isSafeInteger(n), "an offset is too large");
    return n;
  }
  slice(from: number, n: number) {
    return this.all.subarray(this.at(from, n), from + n);
  }
  text(from: number, max = 1024) {
    const end = this.all.indexOf(0, this.at(from, 1));
    need(end >= 0 && end - from <= max, "a text has no end");
    return new TextDecoder().decode(this.all.subarray(from, end));
  }
}
