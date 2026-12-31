import type { Packed } from "@mods/art";

/**
 * Unpacks a "crunched" picture of Unity 2017 and later into plain BC1 or BC3 blocks.
 *
 * An altered version, in TypeScript and cut down to these two formats, of crn_decomp.h from crunch by
 * Richard Geldreich and Binomial LLC with Unity's changes. Zlib licence: licenses/crunch.txt.
 */
export function uncrunch(file: Uint8Array): Packed {
  const u8 = (at: number) => file[at] ?? 0;
  const u16 = (at: number) => (u8(at) << 8) | u8(at + 1);
  const u24 = (at: number) => (u16(at) << 8) | u8(at + 2);
  const [width, height, faces, format] = [u16(12), u16(14), u8(17), u8(18)];
  const alpha = format === DXT5;
  if (u16(0) !== 0x4878 || faces !== 1 || (format !== DXT1 && !alpha)) throw new Error("not a crunched picture this can read");
  if (!width || !height || width > 4096 || height > 4096) throw new Error("a crunched picture of an impossible size");
  const part = (at: number, length: number) => {
    if (at + length > file.length) throw new Error("the crunched picture is cut off");
    return new Codes(file.subarray(at, at + length));
  };
  const palette = (at: number) => ({ codes: () => part(u24(at), u24(at + 3)), count: u16(at + 6) });

  const colours = colourEnds(palette(33));
  const picks = colourPicks(palette(41));
  const alphas = alpha ? alphaEnds(palette(49)) : NONE;
  const alphaPicks = alpha ? alphaSelectors(palette(57)) : NONE;

  const tables = part(u24(67), u16(65));
  const references = tables.table();
  const colourEnd = tables.table();
  const colourPick = tables.table();
  const alphaEnd = alpha ? tables.table() : undefined;
  const alphaPick = alpha ? tables.table() : undefined;

  // The biggest size comes first; the smaller ones after it are left alone.
  const start = u16(70) * 65536 + u16(72);
  const end = u8(16) > 1 ? u16(74) * 65536 + u16(76) : file.length;
  const codes = part(start, end - start);

  const across = (width + 3) >> 2;
  const down = (height + 3) >> 2;
  const data = new Uint8Array(across * down * (alpha ? 16 : 8));
  const out = new DataView(data.buffer);
  // Blocks are stored in groups of two by two, so an odd edge has blocks that are read and dropped.
  const wide = (across + 1) & ~1;
  const above = { way: new Uint8Array(wide), colour: new Uint16Array(wide), alpha: new Uint16Array(wide) };
  let [group, colour, clear] = [0, 0, 0];
  for (let y = 0; y < ((down + 1) >> 1) << 1; y++)
    for (let x = 0; x < wide; x++) {
      if (!(y & 1) && !(x & 1)) group = codes.next(references);
      let way = above.way[x]!;
      if (!(y & 1)) {
        way = group & 3;
        above.way[x] = (group >> 2) & 3;
        group >>= 4;
      }
      if (way === 0) {
        colour = (colour + codes.next(colourEnd)) % colours.length;
        if (alphaEnd) clear = (clear + codes.next(alphaEnd)) % alphas.length;
      }
      if (way < 2) {
        above.colour[x] = colour; // new, or the same as on the left
        above.alpha[x] = clear;
      } else {
        colour = above.colour[x]!;
        clear = above.alpha[x]!;
      }
      const pick = codes.next(colourPick);
      const clearPick = alphaPick ? codes.next(alphaPick) : 0;
      if (x >= across || y >= down) continue;
      let at = (y * across + x) * (alpha ? 16 : 8);
      if (alpha) {
        out.setUint16(at, alphas[clear]!, true);
        for (let i = 0; i < 3; i++) out.setUint16(at + 2 + i * 2, alphaPicks[clearPick * 3 + i] ?? 0, true);
        at += 8;
      }
      out.setUint32(at, colours[colour]!, true);
      out.setUint32(at + 4, picks[pick] ?? 0, true);
    }
  return { format: alpha ? "bc3" : "bc1", data, width, height };
}

const [DXT1, DXT5] = [0, 2];
const NONE = new Uint16Array(0);
interface Palette {
  codes(): Codes;
  count: number;
}

function colourEnds({ codes, count }: Palette): Uint32Array {
  const from = codes();
  const [five, six] = [from.table(), from.table()];
  const tables = [five, six, five, five, six, five];
  const now = [0, 0, 0, 0, 0, 0]; // red, green, blue of one end, then of the other
  if (!count) throw new Error("a crunched picture without colours");
  return Uint32Array.from({ length: count }, () => {
    tables.forEach((t, i) => (now[i] = (now[i]! + from.next(t)) & (t === six ? 63 : 31)));
    const [a, b, c, d, e, f] = now as [number, number, number, number, number, number];
    return c | (b << 5) | (a << 11) | (f << 16) | (e << 21) | (d << 27);
  });
}

function colourPicks({ codes, count }: Palette): Uint32Array {
  const from = codes();
  const table = from.table();
  let s = 0;
  return Uint32Array.from({ length: count }, () => {
    for (let i = 0; i < 32; i += 4) s ^= from.next(table) << i;
    return ((s ^ (s << 1)) & 0xaaaaaaaa) | ((s >>> 1) & 0x55555555);
  });
}

function alphaEnds({ codes, count }: Palette): Uint16Array {
  const from = codes();
  const table = from.table();
  let [a, b] = [0, 0];
  if (!count) throw new Error("a crunched picture without its alpha");
  return Uint16Array.from({ length: count }, () => {
    a = (a + from.next(table)) & 255;
    b = (b + from.next(table)) & 255;
    return a | (b << 8);
  });
}

/** Three times 16 bits for each: which of eight steps between the two ends each of the 16 points takes. */
function alphaSelectors({ codes, count }: Palette): Uint16Array {
  const from = codes();
  const table = from.table();
  const STEPS = [0, 2, 3, 4, 5, 6, 7, 1];
  const out = new Uint16Array(count * 3);
  const now = [0, 0];
  for (let i = 0; i < out.length; i += 3) {
    const [low, high] = now.map((_, half) => {
      let s = 0;
      for (let j = 0; j < 24; j += 6) {
        now[half]! ^= from.next(table) << j;
        const two = (now[half]! >> j) & 63;
        s |= (STEPS[two & 7]! | (STEPS[two >> 3]! << 3)) << j;
      }
      return s;
    }) as [number, number];
    out[i] = low;
    out[i + 1] = (low >> 16) | (high << 8);
    out[i + 2] = high >> 8;
  }
  return out;
}

/** For the next 16 bits of the stream: the symbol, and above it how many bits it took. */
type Table = Uint32Array;
const TABLE_BITS = 16;

/** A stream of bits with prefix codes in it. Past its end come zeros, as in the original. */
class Codes {
  private at = 0;
  private held = 0;
  private count = 0;
  constructor(private readonly bytes: Uint8Array) {}

  private fill(bits: number) {
    while (this.count < bits) {
      this.held = ((this.held << 8) | (this.bytes[this.at++] ?? 0)) & 0xffffff;
      this.count += 8;
    }
  }
  bits(n: number): number {
    this.fill(n);
    this.count -= n;
    return (this.held >> this.count) & ((1 << n) - 1);
  }
  next(table: Table): number {
    this.fill(TABLE_BITS);
    const found = table[(this.held >> (this.count - TABLE_BITS)) & 0xffff]!;
    if (!found) throw new Error("the crunched picture is damaged");
    this.count -= found >> 16;
    return found & 0xffff;
  }

  /** A table of codes is stored as the length of each code, those lengths themselves in prefix codes. */
  table(): Table {
    const count = this.bits(14);
    const lengths = new Uint8Array(count);
    if (!count) return build(lengths);
    const ORDER = [17, 18, 19, 20, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15, 16];
    const small = new Uint8Array(21);
    const sent = this.bits(5);
    if (sent > ORDER.length) throw new Error("the crunched picture is damaged");
    for (let i = 0; i < sent; i++) small[ORDER[i]!] = this.bits(3);
    const codes = build(small);
    for (let i = 0; i < count;) {
      const code = this.next(codes);
      if (code <= 16) lengths[i++] = code;
      else if (code === 17) i += this.bits(3) + 3;
      else if (code === 18) i += this.bits(7) + 11;
      else {
        const times = code === 19 ? this.bits(2) + 3 : this.bits(6) + 7;
        lengths.fill(lengths[i - 1] ?? 0, i, i + times);
        i += times;
      }
    }
    return build(lengths);
  }
}

/** Codes are given out by length, then in the order of the symbols. */
function build(lengths: Uint8Array): Table {
  const table = new Uint32Array(1 << TABLE_BITS);
  let at = 0;
  for (let length = 1; length <= TABLE_BITS; length++)
    for (let symbol = 0; symbol < lengths.length; symbol++) {
      if (lengths[symbol] !== length) continue;
      const span = 1 << (TABLE_BITS - length);
      if (at + span > table.length) throw new Error("the crunched picture is damaged");
      table.fill((length << 16) | symbol, at, at + span);
      at += span;
    }
  return table;
}
