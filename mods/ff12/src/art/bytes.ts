/** Reading little-endian numbers from a piece of a game file. Everything outside it throws, so a broken file stops its own parser and nothing else. */
export class Bytes {
  readonly length: number;
  private readonly view: DataView;
  constructor(readonly data: Uint8Array) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    this.length = data.length;
  }
  u8 = (at: number) => this.view.getUint8(at);
  u16 = (at: number) => this.view.getUint16(at, true);
  s16 = (at: number) => this.view.getInt16(at, true);
  u32 = (at: number) => this.view.getUint32(at, true);
  f32 = (at: number) => this.view.getFloat32(at, true);
  is(at: number, magic: string): boolean {
    if (at < 0 || at + magic.length > this.length) return false;
    for (let i = 0; i < magic.length; i++) if (this.data[at + i] !== magic.charCodeAt(i)) return false;
    return true;
  }
  need(magic: string): this {
    if (!this.is(0, magic)) throw new Error(`not a ${magic} file`);
    return this;
  }
  /** Where the magic comes next, before `end`; -1 when it does not. */
  find(magic: string, from: number, end = this.length): number {
    const first = magic.charCodeAt(0);
    for (let i = this.data.indexOf(first, from); i >= 0 && i + magic.length <= end; i = this.data.indexOf(first, i + 1)) if (this.is(i, magic)) return i;
    return -1;
  }
  cut(from: number, to: number): Bytes {
    if (from < 0 || to < from || to > this.length) throw new Error("reaches outside the file");
    return new Bytes(this.data.subarray(from, to));
  }
  /** The bytes up to the next 0. */
  text(at: number, end = this.length): Uint8Array {
    const stop = this.data.indexOf(0, at);
    if (at < 0 || stop < 0 || stop >= end) throw new Error("a text without an end");
    return this.data.subarray(at, stop);
  }
}

/** A count from a file, no more than what makes sense. */
export function count(n: number, most: number, of: string): number {
  if (n > most) throw new Error(`${n} ${of} make no sense`);
  return n;
}
