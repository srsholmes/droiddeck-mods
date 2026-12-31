import { Bits } from "./bits.ts";
import { readEdges, rounds } from "./shape.ts";

interface Glyph {
  code: number;
  advance: number;
  /** Each round is a closed line of points; those off the line bend it. */
  outline: { x: number; y: number; on: boolean }[][];
}

function readFont(bytes: Uint8Array) {
  const r = new Bits(bytes, 2);
  const flags = r.u8();
  r.u8();
  const name = r.u8();
  r.at += name;
  const n = r.u16();
  const table = r.at;
  const offset = flags & 8 ? r.u32 : r.u16;
  const starts = Array.from({ length: n }, offset);
  const codesAt = table + offset();
  const glyphs = starts.map((start): Glyph => {
    const edges = readEdges(new Bits(bytes, table + start));
    const outline = [...edges.values()].flatMap((e) =>
      rounds(e).map((round) =>
        round.flatMap((edge) => [{ x: edge.from[0], y: -edge.from[1], on: true }, ...(edge.bend ? [{ x: edge.bend[0], y: -edge.bend[1], on: false }] : [])]),
      ),
    );
    return { code: 0, advance: 512, outline };
  });
  r.at = codesAt;
  for (const g of glyphs) g.code = flags & 4 ? r.u16() : r.u8();
  let [ascent, descent] = [900, 250];
  if (flags & 0x80) {
    const signed = () => (r.u16() << 16) >> 16;
    [ascent, descent] = [signed(), signed()];
    signed();
    for (const g of glyphs) g.advance = Math.max(0, signed());
  }
  return { glyphs, ascent, descent };
}

/** Numbers with the large end first, as TrueType has them. */
class Out {
  bytes: number[] = [];
  u8 = (v: number) => void this.bytes.push(v & 255);
  u16 = (...vs: number[]) => {
    for (const v of vs) this.bytes.push((v >> 8) & 255, v & 255);
  };
  u32 = (...vs: number[]) => {
    for (const v of vs) this.u16(Math.floor(v / 65536), v & 65535);
  };
  pad() {
    while (this.bytes.length % 4) this.bytes.push(0);
  }
}
const table = (fill: (o: Out) => void) => {
  const o = new Out();
  fill(o);
  return o.bytes;
};
const EM = 1024;

/** A Flash font as a TrueType file, for `new FontFace()`. It is made from the player's own files each time and never kept. */
export function toTrueType(font: Uint8Array): Uint8Array<ArrayBuffer> {
  const { glyphs: all, ascent, descent } = readFont(font);
  // the characters in rising order, after the one for "not there"
  const byCode = new Map(all.filter((g) => g.code > 0 && g.code < 0xffff).map((g) => [g.code, g]));
  const glyphs: Glyph[] = [{ code: 0, advance: 512, outline: [] }, ...[...byCode.values()].sort((a, b) => a.code - b.code)];

  const points = glyphs.flatMap((g) => g.outline.flat());
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  const least = (v: number[]) => v.reduce((a, b) => Math.min(a, b), 0);
  const most = (v: number[]) => v.reduce((a, b) => Math.max(a, b), 0);
  const box = [least(xs), least(ys), most(xs), most(ys)] as const;
  const widest = Math.max(...glyphs.map((g) => g.advance));

  const loca: number[] = [0];
  const glyf = table((o) => {
    for (const { outline } of glyphs) {
      if (outline.length) {
        const flat = outline.flat();
        o.u16(outline.length, least(flat.map((p) => p.x)), least(flat.map((p) => p.y)), most(flat.map((p) => p.x)), most(flat.map((p) => p.y)));
        let end = -1;
        for (const round of outline) o.u16((end += round.length));
        o.u16(0);
        for (const p of flat) o.u8(p.on ? 1 : 0);
        let last = 0;
        for (const p of flat) (o.u16(p.x - last), (last = p.x));
        last = 0;
        for (const p of flat) (o.u16(p.y - last), (last = p.y));
        o.pad();
      }
      loca.push(o.bytes.length);
    }
  });

  // one run of characters per piece: simple, and there are few hundred
  const codes = glyphs.slice(1).map((g) => g.code);
  const segments = [...codes, 0xffff];
  const cmap = table((o) => {
    const n = segments.length;
    const power = 2 ** Math.floor(Math.log2(n));
    o.u16(0, 1, 3, 1);
    o.u32(12);
    o.u16(4, 16 + 8 * n, 0, 2 * n, 2 * power, Math.log2(power), 2 * (n - power));
    o.u16(...segments, 0, ...segments);
    o.u16(...segments.map((c, i) => (c === 0xffff ? 1 : i + 1 - c)));
    o.u16(...segments.map(() => 0));
  });

  const tables: Record<string, number[]> = {
    "OS/2": table((o) => {
      o.u16(4, 512, 400, 5, 0, 650, 700, 0, 140, 650, 700, 0, 480, 50, 258, 0);
      for (let i = 0; i < 10; i++) o.u8(0);
      o.u32(1, 0, 0, 0, 0x20202020);
      o.u16(0x40, codes[0] ?? 32, codes.at(-1) ?? 32, ascent, -descent, 0, ascent, descent);
      o.u32(1, 0);
      o.u16(500, 700, 0, 32, 1);
    }),
    cmap,
    glyf,
    head: table((o) => {
      o.u32(0x10000, 0x10000, 0, 0x5f0f3cf5);
      o.u16(0, EM);
      o.u32(0, 0, 0, 0);
      o.u16(...box, 0, 8, 2, 1, 0);
    }),
    hhea: table((o) => {
      o.u32(0x10000);
      o.u16(ascent, -descent, 0, widest, box[0], 0, box[2], 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length);
    }),
    hmtx: table((o) => {
      for (const g of glyphs) o.u16(g.advance, least(g.outline.flat().map((p) => p.x)));
    }),
    loca: table((o) => o.u32(...loca)),
    maxp: table((o) => {
      o.u32(0x10000);
      o.u16(glyphs.length, Math.max(...glyphs.map((g) => g.outline.flat().length)), Math.max(...glyphs.map((g) => g.outline.length)));
      o.u16(0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0);
    }),
    name: table((o) => {
      const text = "Game lettering";
      const records = [1, 2, 4, 6];
      o.u16(0, records.length, 6 + 12 * records.length);
      for (const id of records) o.u16(3, 1, 0x409, id, text.length * 2, 0);
      for (const c of text) o.u16(c.charCodeAt(0));
    }),
    post: table((o) => o.u32(0x30000, 0, 0, 0, 0, 0, 0, 0)),
  };

  const sum = (bytes: number[]) => {
    let s = 0;
    for (let i = 0; i < bytes.length; i += 4)
      s = (s + (((bytes[i]! << 24) | ((bytes[i + 1] ?? 0) << 16) | ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0)) >>> 0)) % 2 ** 32;
    return s;
  };
  const list = Object.entries(tables);
  const file = new Out();
  const power = 2 ** Math.floor(Math.log2(list.length));
  file.u32(0x10000);
  file.u16(list.length, 16 * power, Math.log2(power), 16 * (list.length - power));
  let at = 12 + 16 * list.length;
  for (const [name, bytes] of list) {
    for (const c of name) file.u8(c.charCodeAt(0));
    file.u32(sum(bytes), at, bytes.length);
    at += Math.ceil(bytes.length / 4) * 4;
  }
  const out = new Uint8Array(at);
  out.set(file.bytes);
  at = file.bytes.length;
  for (const [, bytes] of list) {
    out.set(bytes, at);
    at += Math.ceil(bytes.length / 4) * 4;
  }
  return out;
}
