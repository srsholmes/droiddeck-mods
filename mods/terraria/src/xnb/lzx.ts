/**
 * Unpacks the LZX compression the game's picture files (.xnb) use. Written from Microsoft's published description of the
 * format ([MS-PATCH], section 2); XNA splits the stream into frames of 32 KB, each with its own small header.
 */
const FRAME = 0x8000;
const MIN_MATCH = 2;
const PRE_SYMBOLS = 20;
const LENGTH_SYMBOLS = 249;
const ALIGNED_SYMBOLS = 8;
const WINDOW_BITS = 16;
const SLOTS = WINDOW_BITS * 2;

const EXTRA_BITS: number[] = [];
const BASE: number[] = [];
for (let slot = 0, base = 0; slot < SLOTS; slot++) {
  const extra = slot < 4 ? 0 : (slot >> 1) - 1;
  EXTRA_BITS.push(extra);
  BASE.push(base);
  base += 1 << extra;
}

/** Bits are read from 16-bit little-endian words, highest bit first. */
class Bits {
  at: number;
  private buffer = 0;
  private left = 0;
  constructor(
    private readonly data: Uint8Array,
    start: number,
    private readonly end: number,
  ) {
    this.at = start;
  }
  private fill() {
    const low = this.at < this.end ? this.data[this.at]! : 0;
    const high = this.at + 1 < this.end ? this.data[this.at + 1]! : 0;
    // Reading a little past the end is normal; much further means a damaged file.
    if (this.at > this.end + 8) throw new Error("LZX: ran out of data");
    this.at += 2;
    this.buffer = ((this.buffer << 16) | (high << 8) | low) >>> 0;
    this.left += 16;
  }
  read(count: number): number {
    if (count > 16) {
      const high = this.read(count - 16);
      return high * 0x10000 + this.read(16);
    }
    if (count === 0) return 0;
    const value = this.peek(count);
    this.left -= count;
    return value;
  }
  peek(count: number): number {
    if (this.left < count) this.fill();
    return (this.buffer >>> (this.left - count)) & ((1 << count) - 1);
  }
  skip(count: number) {
    this.left -= count;
  }
  /** Raw bytes start at the next whole word. A full unread word goes back. */
  align() {
    if (this.left === 0) this.at += 2;
    else if (this.left > 16) this.at -= 2;
    this.left = 0;
    this.buffer = 0;
  }
}

/** Canonical Huffman codes of at most 16 bits, looked up in one step. */
class Tree {
  private table = new Uint16Array(0);
  private longest = 0;
  readonly lengths: Uint8Array;
  constructor(size: number) {
    this.lengths = new Uint8Array(size);
  }
  build() {
    let longest = 0;
    for (const length of this.lengths) if (length > longest) longest = length;
    this.longest = longest;
    if (longest === 0) return;
    this.table = new Uint16Array(1 << longest);
    let at = 0;
    for (let bits = 1; bits <= longest; bits++) {
      const room = 1 << (longest - bits);
      for (let symbol = 0; symbol < this.lengths.length; symbol++) {
        if (this.lengths[symbol] !== bits) continue;
        if (at + room > this.table.length) throw new Error("LZX: impossible code");
        this.table.fill(symbol, at, at + room);
        at += room;
      }
    }
  }
  next(bits: Bits): number {
    if (this.longest === 0) throw new Error("LZX: empty code");
    const symbol = this.table[bits.peek(this.longest)]!;
    bits.skip(this.lengths[symbol]!);
    return symbol;
  }
}

function readLengths(bits: Bits, lengths: Uint8Array, from: number, to: number) {
  const pre = new Tree(PRE_SYMBOLS);
  for (let i = 0; i < PRE_SYMBOLS; i++) pre.lengths[i] = bits.read(4);
  pre.build();
  for (let i = from; i < to; ) {
    const code = pre.next(bits);
    let run = 1;
    let value = 0;
    if (code === 17) run = 4 + bits.read(4);
    else if (code === 18) run = 20 + bits.read(5);
    else {
      let delta = code;
      if (code === 19) {
        run = 4 + bits.read(1);
        delta = pre.next(bits);
      }
      value = (lengths[i]! + 17 - delta) % 17;
    }
    for (; run > 0 && i < to; run--) lengths[i++] = value;
  }
}

/** @param size how many bytes come out */
export function unpackLzx(data: Uint8Array, start: number, size: number): Uint8Array {
  const out = new Uint8Array(size);
  const main = new Tree(256 + SLOTS * 8);
  const long = new Tree(LENGTH_SYMBOLS);
  const aligned = new Tree(ALIGNED_SYMBOLS);
  let [r0, r1, r2] = [1, 1, 1];
  let begun = false;
  let kind = 0;
  let rest = 0;
  let total = 0;
  let put = 0;
  let at = start;

  while (put < size) {
    // 0xFF: this frame gives its own unpacked size; otherwise it is a whole 32 KB.
    let frame = FRAME;
    if (data[at] === 0xff) {
      frame = (data[at + 1]! << 8) | data[at + 2]!;
      at += 3;
    }
    const packed = (data[at]! << 8) | data[at + 1]!;
    at += 2;
    if (!packed || !frame || at + packed > data.length) throw new Error("LZX: bad frame");
    const bits = new Bits(data, at, at + packed);
    at += packed;
    const frameEnd = Math.min(size, put + frame);
    if (!begun) {
      begun = true;
      if (bits.read(1)) bits.read(32); // a translation for programs; pictures do not use it
    }

    while (put < frameEnd) {
      if (rest === 0) {
        if (kind === 3 && total & 1) bits.at++;
        kind = bits.read(3);
        rest = total = bits.read(24);
        if (kind === 2) {
          for (let i = 0; i < ALIGNED_SYMBOLS; i++) aligned.lengths[i] = bits.read(3);
          aligned.build();
        }
        if (kind === 1 || kind === 2) {
          readLengths(bits, main.lengths, 0, 256);
          readLengths(bits, main.lengths, 256, main.lengths.length);
          main.build();
          readLengths(bits, long.lengths, 0, LENGTH_SYMBOLS);
          long.build();
        } else if (kind === 3) {
          bits.align();
          const word = () => {
            const p = bits.at;
            bits.at += 4;
            return data[p]! | (data[p + 1]! << 8) | (data[p + 2]! << 16) | (data[p + 3]! << 24);
          };
          r0 = word();
          r1 = word();
          r2 = word();
        } else throw new Error(`LZX: unknown block ${kind}`);
      }
      const blockEnd = Math.min(frameEnd, put + rest);
      const from = put;
      if (kind === 3) {
        out.set(data.subarray(bits.at, bits.at + blockEnd - put), put);
        bits.at += blockEnd - put;
        put = blockEnd;
      }
      while (put < blockEnd) {
        const symbol = main.next(bits);
        if (symbol < 256) {
          out[put++] = symbol;
          continue;
        }
        let length = (symbol - 256) & 7;
        if (length === 7) length += long.next(bits);
        length += MIN_MATCH;
        const slot = (symbol - 256) >> 3;
        let offset: number;
        if (slot === 0) offset = r0;
        else if (slot === 1) {
          offset = r1;
          r1 = r0;
          r0 = offset;
        } else if (slot === 2) {
          offset = r2;
          r2 = r0;
          r0 = offset;
        } else {
          const extra = EXTRA_BITS[slot]!;
          offset = BASE[slot]! - 2;
          if (kind === 2 && extra >= 3) offset += bits.read(extra - 3) * 8 + aligned.next(bits);
          else offset += bits.read(extra);
          r2 = r1;
          r1 = r0;
          r0 = offset;
        }
        if (offset < 1 || offset > put) throw new Error("LZX: reaches before the start");
        const end = Math.min(size, put + length);
        for (; put < end; put++) out[put] = out[put - offset]!;
      }
      rest -= put - from;
      if (rest < 0) throw new Error("LZX: block too long");
    }
  }
  return out;
}
