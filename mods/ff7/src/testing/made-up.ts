// A made-up field in FF7's own file format, so tests and fixtures need nothing from the game. Not part of the page.
class Writer {
  bytes: number[] = [];
  u8(...v: number[]) {
    this.bytes.push(...v.map((n) => n & 255));
    return this;
  }
  u16(...v: number[]) {
    for (const n of v) this.u8(n, n >> 8);
    return this;
  }
  u32(...v: number[]) {
    for (const n of v) this.u8(n, n >> 8, n >> 16, n >> 24);
    return this;
  }
  pair(x: number, y: number) {
    return this.u16(x & 0xffff, y & 0xffff);
  }
  text(s: string, size = s.length) {
    for (let i = 0; i < size; i++) this.u8(i < s.length ? s.charCodeAt(i) : 0);
    return this;
  }
}

/** Plain letters to FF7's text code, with its end mark. */
export const toFf7 = (s: string) => [...[...s].map((c) => c.charCodeAt(0) - 0x20), 0xff];

const WIDTH = 480;
const HEIGHT = 352;

/** 15-bit colour as FF7 stores it, from 0-1 red, green, blue. */
const colour = (r: number, g: number, b: number) => {
  const c = [r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 31)) as [number, number, number];
  return c[0] | (c[1] << 5) | (c[2] << 10) || 1 << 15;
};

/** A dusk valley: sky, two ridges, a path and a hut. Only one painter's trick each. */
function valley(x: number, y: number): [number, number, number] {
  const ridge = (k: number, h: number, base: number) => base - h * Math.abs(Math.sin(x / k) + 0.45 * Math.sin(x / (k * 0.37) + 1)) * 0.6;
  const path = 236 + 26 * Math.sin(x / 75) + (x - 240) * 0.08;
  if (x > 330 && x < 384 && y > 168 && y < 212) return x > 350 && x < 364 && y > 184 ? [1, 0.8, 0.35] : [0.36, 0.2, 0.16];
  if (y > 146 && y <= 170 && Math.abs(x - 357) < (y - 146) * 1.6) return [0.2, 0.36, 0.3];
  if (y > ridge(58, 46, 214)) {
    const near = (y - 150) / 200;
    const track = Math.abs(y - path) < 7 + near * 12;
    const grain = (((x * 7 + y * 13) % 11) / 11) * 0.06;
    return track ? [0.62 + grain, 0.48 + grain, 0.34] : [0.1 + near * 0.12 + grain, 0.22 + near * 0.12 + grain, 0.22 + near * 0.05];
  }
  if (y > ridge(97, 74, 178)) return [0.27, 0.16, 0.36];
  const t = y / 190;
  const sun = Math.max(0, 1 - Math.hypot(x - 130, y - 122) / 90);
  return [0.35 + 0.6 * t + sun * 0.4, 0.16 + 0.34 * t + sun * 0.4, 0.42 - 0.1 * t + sun * 0.1];
}

/** What a widescreen mod adds around the painting: columns of one flat colour, and a declared size that is larger. */
export interface Filler {
  columns: number;
  declared: number;
}

function paintingSections(width: number, filler: Filler = { columns: 0, declared: 0 }): { palette: number[]; painting: number[] } {
  const cols = width / 16;
  const rows = HEIGHT / 16;
  const palette = new Map<number, number>();
  const tiles = new Map<string, number>();
  const where: number[] = [];
  const pages: Uint8Array[] = [];
  for (let ty = 0; ty < rows; ty++)
    for (let tx = 0; tx < cols; tx++) {
      const px: number[] = [];
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const [r, g, b] = valley((WIDTH - width) / 2 + tx * 16 + x, ty * 16 + y);
          // 16 steps a colour, so one palette is enough
          let c = colour(Math.round(r * 9) / 9, Math.round(g * 9) / 9, Math.round(b * 7) / 7);
          if (!palette.has(c) && palette.size >= 255) c = [...palette.keys()].reduce((p, q) => (distance(q, c) < distance(p, c) ? q : p));
          if (!palette.has(c)) palette.set(c, palette.size + 1);
          px.push(palette.get(c)!);
        }
      const key = px.join();
      if (!tiles.has(key)) {
        const n = tiles.size;
        tiles.set(key, n);
        const page = (pages[n >> 8] ??= new Uint8Array(65536));
        px.forEach((v, i) => (page[(((n & 255) >> 4) * 16 + (i >> 4)) * 256 + (n & 15) * 16 + (i & 15)] = v));
      }
      where.push(tiles.get(key)!);
    }
  const places = where.map((n, i) => ({ n, x: (i % cols) * 16 - width / 2, y: Math.floor(i / cols) * 16 - HEIGHT / 2 }));
  if (filler.columns) {
    const flat = tiles.size;
    const page = (pages[flat >> 8] ??= new Uint8Array(65536));
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) page[(((flat & 255) >> 4) * 16 + y) * 256 + (flat & 15) * 16 + x] = 1;
    for (let c = 0; c < filler.columns; c++)
      for (let y = 0; y < rows; y++) for (const x of [-width / 2 - 16 * (c + 1), width / 2 + 16 * c]) places.push({ n: flat, x, y: y * 16 - HEIGHT / 2 });
  }
  const colours = new Writer()
    .u32(12 + 512)
    .u16(0, 480, 256, 1)
    .u16(0, ...palette.keys());
  while (colours.bytes.length < 12 + 512) colours.u16(0);
  const w = new Writer()
    .u16(0, 1)
    .u8(1)
    .text("PALETTE")
    .text("", 24)
    .text("BACK")
    .u16(width + filler.declared, HEIGHT + filler.declared, places.length, 1)
    .u16(0, 0);
  places.forEach(({ n, x, y }) => {
    w.pair(x, y);
    w.u32(0)
      .u16((n & 15) * 16, ((n & 255) >> 4) * 16, 0, 0, 16, 16, 0, 0)
      .u8(0, 0, 0, 0)
      .u16(0, n >> 8, 0, 0);
    w.text("", 16);
  });
  w.text("", 40).text("TEXTURE");
  for (let i = 0; i < 42; i++) {
    if (!pages[i]) {
      w.u16(0);
      continue;
    }
    w.u16(1, 0, 1);
    for (const v of pages[i]!) w.bytes.push(v);
  }
  return { palette: colours.bytes, painting: w.text("END").bytes };
}

function distance(a: number, b: number) {
  const d = (s: number) => ((a >> s) & 31) - ((b >> s) & 31);
  return d(0) ** 2 + d(5) ** 2 + d(10) ** 2;
}

const xyz = (x: number, y: number, z = 0) => [x, y, z].flatMap((v) => [v & 255, (v >> 8) & 255]);

/** The switch (byte * 8 + bit) the made-up chest sets when it is opened. */
export const CHEST_BIT = (1 * 256 + 10) * 8 + 3;
/** The switch of the find on the floor. */
export const FLOOR_BIT = (1 * 256 + 10) * 8 + 4;

function scripts(): number[] {
  const RET = 0;
  const entities: { name: string; main: number[]; ok?: number[] }[] = [
    { name: "cloud", main: [0xa0, 0, 0xa1, 0, RET] },
    // model 1 stands at (95, -30), gives item 1, sets bit 3 of bank 3, byte 10
    { name: "box", main: [0xa1, 1, 0xa5, 0, 0, ...xyz(95, -30), 0, 0, RET], ok: [0x58, 0, 1, 0, 1, 0x82, 0x30, 10, 3, RET] },
    // a line to press [OK] at: materia 49, bit 4
    { name: "find", main: [0xd0, ...xyz(-150, -85), ...xyz(-130, -85), RET], ok: [0x5b, 0, 0, 49, 0, 0, 0, 0x82, 0x30, 10, 4, RET] },
    { name: "savep", main: [0xa1, 2, 0xa5, 0, 0, ...xyz(20, -95), 0, 0, RET] },
    // a line that leads to field 200
    { name: "door", main: [0xd0, ...xyz(110, 5), ...xyz(125, 5), RET], ok: [0x60, 200, 0, 0, 0, 0, 0, 0, 0, 0, RET] },
  ];
  const head = 32 + 8 * entities.length;
  let at = head + 64 * entities.length;
  const table = new Writer();
  const code: number[] = [];
  for (const e of entities) {
    const main = at + code.length;
    code.push(...e.main);
    const ok = at + code.length;
    code.push(...(e.ok ?? [RET]));
    table.u16(main, ...Array<number>(31).fill(ok));
  }
  const w = new Writer()
    .u16(0)
    .u8(entities.length, 3)
    .u16(at + code.length, 0)
    .text("", 24);
  for (const e of entities) w.text(e.name, 8);
  w.bytes.push(...table.bytes, ...code);
  return w.u16(0).bytes;
}

/** Looks straight on: one field unit is one painting pixel, height goes up. */
const camera = () =>
  new Writer()
    .u16(4096, 0, 0, 0, -4096 & 0xffff, 0, 0, 0, 1, 0)
    .u32(0, 0, 1000)
    .u32(0)
    .u16(1000).bytes;

const floor = () =>
  new Writer()
    .u32(2)
    .u16(-220 & 0xffff, -60 & 0xffff, 0, 0, 220, -60 & 0xffff, 0, 0, 220, -110 & 0xffff, 0, 0)
    .u16(-220 & 0xffff, -60 & 0xffff, 0, 0, 220, -110 & 0xffff, 0, 0, -220 & 0xffff, -110 & 0xffff, 0, 0).bytes;

function doors(): number[] {
  const w = new Writer().text("", 0x38);
  for (let i = 0; i < 12; i++) {
    if (i === 0) w.u16(-215 & 0xffff, -60 & 0xffff, 0, -215 & 0xffff, -80 & 0xffff, 0, 0, 0, 0, 12, 0, 0);
    else w.u16(0, 0, 0, 0, 0, 0, 0, 0, 0, 0x7fff, 0, 0);
  }
  return w.bytes;
}

/** Section number to bytes, for the six sections the game side sends. `width`: of the painting, a multiple of 32; it keeps the middle. */
export function madeUpField(width = WIDTH, filler?: Filler): Map<number, Uint8Array> {
  const { palette, painting } = paintingSections(width, filler);
  const s: [number, number[]][] = [
    [0, scripts()],
    [1, camera()],
    [3, palette],
    [4, floor()],
    [7, doors()],
    [8, painting],
  ];
  return new Map(s.map(([n, b]) => [n, Uint8Array.from(b)]));
}

/** The whole field file as the game has it in memory: a header and nine sections. */
export function madeUpFile(width = WIDTH): Uint8Array {
  const field = madeUpField(width);
  const w = new Writer().u16(0).u32(9);
  let at = 42;
  const all = Array.from({ length: 9 }, (_, i) => field.get(i) ?? new Uint8Array(8));
  for (const s of all) {
    w.u32(at);
    at += 4 + s.length;
  }
  for (const s of all) {
    w.u32(s.length);
    for (const v of s) w.bytes.push(v);
  }
  return Uint8Array.from(w.bytes);
}

/** 128 attacks and 96 materia with a few filled in: Lightning, Fire, Restore and Enemy Skill as the game has them. */
export function madeUpTables(): { attacks: Uint8Array; materia: Uint8Array } {
  const attacks = new Uint8Array(128 * 28);
  const attack = (n: number, mp: number, power: number, elements: number, target = 0b1111) => {
    attacks[n * 28 + 4] = mp;
    attacks[n * 28 + 0x0c] = target;
    attacks[n * 28 + 0x0f] = power;
    attacks[n * 28 + 0x18] = elements & 255;
    attacks[n * 28 + 0x19] = elements >> 8;
  };
  attack(0, 5, 5, 512, 0b1101);
  attack(27, 4, 8, 1);
  attack(28, 22, 20, 1);
  attack(33, 4, 8, 4);
  attack(34, 22, 20, 4);
  attack(35, 52, 64, 4);
  attack(59, 40, 30, 4, 0b10111);
  attack(75, 34, 255, 512, 0b101);
  attack(80, 10, 14, 1, 0b11);
  attack(85, 34, 52, 64, 0b111);
  const materia = new Uint8Array(96 * 20).fill(0xff);
  const teach = (n: number, type: number, levels: number[], spells: number[]) => {
    levels.forEach((ap, i) => {
      materia[n * 20 + 2 * i] = (ap / 100) & 255;
      materia[n * 20 + 2 * i + 1] = (ap / 100) >> 8;
    });
    materia[n * 20 + 0x0d] = type;
    spells.forEach((s, i) => (materia[n * 20 + 0x0e + i] = s));
  };
  teach(44, 7, [], []);
  teach(49, 9, [2500, 18000, 35000], [27, 28]);
  teach(51, 9, [2500, 18000, 35000], [33, 34, 35]);
  teach(57, 9, [2500, 18000, 35000], [0]);
  teach(77, 11, [10000], [59]);
  return { attacks, materia };
}
