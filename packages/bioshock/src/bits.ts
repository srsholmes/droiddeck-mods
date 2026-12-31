/** Numbers of a Flash file: whole bytes with the small end first, and fields of any width in bits. Reading past the end throws. */
export class Bits {
  private bit = 0;
  constructor(
    readonly bytes: Uint8Array,
    public at = 0,
  ) {}
  /** Goes on with the next whole byte. */
  align() {
    if (this.bit) [this.bit, this.at] = [0, this.at + 1];
  }
  u(width: number): number {
    let v = 0;
    for (let i = 0; i < width; i++) {
      const byte = this.bytes[this.at];
      if (byte === undefined) throw new Error("the file is cut off");
      v = v * 2 + ((byte >> (7 - this.bit)) & 1);
      if (++this.bit === 8) [this.bit, this.at] = [0, this.at + 1];
    }
    return v;
  }
  i(width: number): number {
    const v = this.u(width);
    return width && v >= 2 ** (width - 1) ? v - 2 ** width : v;
  }
  private whole(size: number): number {
    this.align();
    let v = 0;
    for (let i = 0; i < size; i++) {
      const byte = this.bytes[this.at++];
      if (byte === undefined) throw new Error("the file is cut off");
      v += byte * 256 ** i;
    }
    return v;
  }
  u8 = () => this.whole(1);
  u16 = () => this.whole(2);
  u32 = () => this.whole(4);
  /** A text that ends with a zero. */
  text(): string {
    this.align();
    const end = this.bytes.indexOf(0, this.at);
    if (end < 0) throw new Error("the file is cut off");
    const s = String.fromCharCode(...this.bytes.subarray(this.at, end));
    this.at = end + 1;
    return s;
  }
}

/** x' = a x + c y + x0, y' = b x + d y + y0, as CSS and SVG write it. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, x: number, y: number];
export const STILL: Matrix = [1, 0, 0, 1, 0, 0];
/** First `inner`, then `outer`. */
export const times = ([a, b, c, d, x, y]: Matrix, [A, B, C, D, X, Y]: Matrix): Matrix => [
  a * A + c * B,
  b * A + d * B,
  a * C + c * D,
  b * C + d * D,
  a * X + c * Y + x,
  b * X + d * Y + y,
];
export function readMatrix(r: Bits): Matrix {
  r.align();
  let [a, b, c, d] = [1, 0, 0, 1];
  if (r.u(1)) {
    const n = r.u(5);
    [a, d] = [r.i(n) / 65536, r.i(n) / 65536];
  }
  if (r.u(1)) {
    const n = r.u(5);
    [b, c] = [r.i(n) / 65536, r.i(n) / 65536];
  }
  const n = r.u(5);
  const [x, y] = [r.i(n), r.i(n)];
  r.align();
  return [a, b, c, d, x, y];
}
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export function readBox(r: Bits): Box {
  r.align();
  const n = r.u(5);
  const box = { left: r.i(n), right: r.i(n), top: r.i(n), bottom: r.i(n) };
  r.align();
  return box;
}
