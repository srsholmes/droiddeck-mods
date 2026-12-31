/** Letters as rows of points: bit 7 is the left one. */
export type Glyphs = ReadonlyMap<number, readonly number[]>;

const CELL = 8;
/** Font units in a point. */
const UNIT = 128;
const EM = CELL * UNIT;
/** Points below the line the letters stand on. */
const BELOW = 1;

/** Which letters a .fontmeta names, in the order of the picture. Undefined when it is not one of 8 by 8. */
export function lettersOf(fontmeta: string): number[] | undefined {
  if (!/<width>8<\/width>/.test(fontmeta) || !/<height>8<\/height>/.test(fontmeta)) return undefined;
  const chars = /<chars>([\s\S]*?)<\/chars>/.exec(fontmeta)?.[1] ?? "";
  const letters: number[] = [];
  for (const [, from, to] of chars.matchAll(/<range\s+start="(0x[0-9a-f]+)"\s+end="(0x[0-9a-f]+)"/gi)) {
    for (let c = Number(from); c <= Number(to) && letters.length < 10_000; c++) letters.push(c);
  }
  return letters.length ? letters : undefined;
}

/** Cuts the picture of a font (RGBA) into its letters. */
export function glyphsOf(rgba: Uint8ClampedArray, width: number, letters: readonly number[]): Map<number, number[]> {
  const perRow = Math.floor(width / CELL);
  const height = rgba.length / 4 / width;
  const glyphs = new Map<number, number[]>();
  letters.forEach((code, i) => {
    const [x0, y0] = [(i % perRow) * CELL, Math.floor(i / perRow) * CELL];
    if (y0 + CELL > height) return;
    glyphs.set(
      code,
      Array.from({ length: CELL }, (_, y) =>
        Array.from({ length: CELL }, (_, x) => ((rgba[4 * ((y0 + y) * width + x0 + x) + 3] ?? 0) > 127 ? 0x80 >> x : 0)).reduce((a, b) => a | b, 0),
      ),
    );
  });
  return glyphs;
}

type Point = [number, number];
/** The outlines of the filled points, corner by corner, clockwise around what is filled. One outline has no seams at any size. */
export function outlines(rows: readonly number[]): Point[][] {
  const on = (x: number, y: number) => x >= 0 && x < CELL && y >= 0 && y < CELL && ((rows[y] ?? 0) & (0x80 >> x)) !== 0;
  /** Edges with the filled side on their right, by where they start. */
  const edges = new Map<string, Point[]>();
  const edge = (from: Point, to: Point) => void edges.set(`${from}`, [...(edges.get(`${from}`) ?? []), to]);
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) edge([x, y], [x + 1, y]);
      if (!on(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
      if (!on(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
      if (!on(x - 1, y)) edge([x, y + 1], [x, y]);
    }
  const loops: Point[][] = [];
  for (const start of [...edges.keys()]) {
    while (edges.get(start)?.length) {
      const loop: Point[] = [];
      let at = start.split(",").map(Number) as Point;
      let came: Point = [0, 0];
      do {
        const next = edges.get(`${at}`)!;
        // where two filled points only touch at a corner, turn right: each keeps its own outline
        const right = next.findIndex((n) => n[0] - at[0] === -came[1] && n[1] - at[1] === came[0]);
        const [to] = next.splice(Math.max(0, right), 1);
        const way: Point = [to![0] - at[0], to![1] - at[1]];
        if (way[0] !== came[0] || way[1] !== came[1]) loop.push(at);
        [came, at] = [way, to!];
      } while (`${at}` !== start);
      loops.push(loop);
    }
  }
  return loops;
}

class Bytes {
  readonly out: number[] = [];
  u8 = (...v: number[]) => (this.out.push(...v.map((n) => n & 255)), this);
  u16 = (...v: number[]) => (v.forEach((n) => this.u8(n >> 8, n)), this);
  u32 = (...v: number[]) => (v.forEach((n) => this.u16(n >>> 16, n)), this);
  pad = () => {
    while (this.out.length % 4) this.out.push(0);
    return this;
  };
}

function glyf(rows: readonly number[]): number[] {
  const loops = outlines(rows).map((l) => l.map(([x, y]): Point => [x * UNIT, (CELL - BELOW - y) * UNIT]));
  const all = loops.flat();
  if (!all.length) return [];
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const b = new Bytes().u16(loops.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  let end = -1;
  for (const l of loops) b.u16((end += l.length));
  b.u16(0);
  for (const _ of all) b.u8(1); // a corner, both steps written in full
  for (const axis of [0, 1] as const) all.reduce((was, p) => (b.u16(p[axis] - was), p[axis]), 0);
  return b.pad().out;
}

/** A TrueType font with these letters, all as wide as the game's: 8 points. Its size in CSS is the height of 8 points. */
export function makeFont(glyphs: Glyphs, family: string): ArrayBuffer {
  const codes = [...glyphs.keys()].filter((c) => c > 0 && c < 0xffff).sort((a, b) => a - b);
  const drawn = [[0x7e, 0x42, 0x42, 0x42, 0x42, 0x42, 0x7e, 0], ...codes.map((c) => glyphs.get(c)!)];
  const shapes = drawn.map(glyf);
  const outline = new Bytes();
  const loca = new Bytes().u32(0);
  for (const s of shapes) (s.forEach((n) => outline.out.push(n)), loca.u32(outline.out.length));
  const count = drawn.length;
  const points = Math.max(...drawn.map((r) => outlines(r).flat().length));
  const contours = Math.max(...drawn.map((r) => outlines(r).length));
  const [up, down] = [(CELL - BELOW) * UNIT, BELOW * UNIT];

  /** Runs of letters that follow each other. */
  const runs: { from: number; to: number; glyph: number }[] = [];
  codes.forEach((c, i) => {
    const last = runs.at(-1);
    if (last && last.to === c - 1) last.to = c;
    else runs.push({ from: c, to: c, glyph: i + 1 });
  });
  runs.push({ from: 0xffff, to: 0xffff, glyph: 0 });
  const n = runs.length;
  const power = 2 ** Math.floor(Math.log2(n));
  const map = new Bytes()
    .u16(4, 16 + 8 * n, 0, 2 * n, 2 * power, Math.log2(power), 2 * (n - power))
    .u16(...runs.map((r) => r.to))
    .u16(0)
    .u16(...runs.map((r) => r.from))
    .u16(...runs.map((r) => (r.from === 0xffff ? 1 : r.glyph - r.from)))
    .u16(...runs.map(() => 0));
  const names = [family, "Regular", family, family, "1", family.replaceAll(" ", "")];
  const text = names.map((s) => [...s].flatMap((c) => [0, c.charCodeAt(0)]));
  const name = new Bytes().u16(0, names.length, 6 + 12 * names.length);
  let at = 0;
  text.forEach((t, i) => (name.u16(3, 1, 0x409, i + 1, t.length, at), (at += t.length)));
  name.u8(...text.flat());

  const tables: Record<string, Bytes> = {
    "OS/2": new Bytes()
      .u16(4, EM, 400, 5, 0, 512, 512, 0, 0, 512, 512, 0, 256, 64, 256, 0)
      .u8(0, 0, 0, 9, 0, 0, 0, 0, 0, 0)
      .u32(1, 0, 0, 0, 0x20202020)
      .u16(0x40, codes[0] ?? 0, codes.at(-1) ?? 0, up, -down, 0, up, down)
      .u32(1, 0)
      .u16(5 * UNIT, 7 * UNIT, 0, 32, 1),
    cmap: new Bytes().u16(0, 1, 3, 1).u32(12),
    glyf: outline,
    head: new Bytes().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, EM).u32(0, 0, 0, 0).u16(0, -down, EM, up, 0, 8, 2, 1, 0),
    hhea: new Bytes().u32(0x10000).u16(up, -down, 0, EM, 0, 0, EM, 1, 0, 0, 0, 0, 0, 0, 0, count),
    hmtx: new Bytes(),
    loca,
    maxp: new Bytes().u32(0x10000).u16(count, points, contours, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
    name,
    post: new Bytes().u32(0x30000, 0).u16(-UNIT, 64).u32(1, 0, 0, 0, 0),
  };
  tables.cmap!.u8(...map.out);
  for (const r of drawn) {
    const xs = outlines(r).flat();
    tables.hmtx!.u16(EM, xs.length ? Math.min(...xs.map((p) => p[0])) * UNIT : 0);
  }

  const sum = (bytes: readonly number[]) => {
    let s = 0;
    for (let i = 0; i < bytes.length; i += 4)
      s = (s + ((bytes[i] ?? 0) * 0x1000000 + ((bytes[i + 1] ?? 0) << 16) + ((bytes[i + 2] ?? 0) << 8) + (bytes[i + 3] ?? 0))) >>> 0;
    return s;
  };
  const tags = Object.keys(tables).sort();
  const file = new Bytes().u32(0x10000).u16(tags.length, 128, 3, 16 * tags.length - 128);
  let offset = 12 + 16 * tags.length;
  for (const tag of tags) {
    const { length } = tables[tag]!.out;
    file.u8(...[...tag].map((c) => c.charCodeAt(0))).u32(sum(tables[tag]!.out), offset, length);
    offset += Math.ceil(length / 4) * 4;
  }
  for (const tag of tags) for (const byte of tables[tag]!.pad().out) file.out.push(byte);
  return Uint8Array.from(file.out).buffer;
}
