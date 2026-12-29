import type { Pixels } from "./phyre.ts";

/**
 * Builds a TrueType font from the game's own two sheets of letters, so the page is set in the game's menu font.
 * It exists only in the page's memory. Letters are traced where the sheet is half covered.
 */

const CELL_W = 56;
const CELL_H = 79;
const PER_ROW = 9;
const BASELINE = 64;
/** Font units a pixel of the sheet. */
const K = 12;
const EM = 64 * K;
const ASCENT = 62 * K;
const DESCENT = 16 * K;

const range = (from: string, to: string) =>
  Array.from({ length: to.charCodeAt(0) - from.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(from.charCodeAt(0) + i)).join("");
const ORDER = `${range("0", "9")}${range(" ", "/")}:;<=>?${range("A", "Z")}[\\]^_‘${range("a", "z")}{¦}`;
const EXTRA: Record<string, number> = { "·": 94, "→": 108, "’": 165, "•": 166, "×": 182, "★": 188, "…": 163, "°": 107, "“": 100, "–": ORDER.indexOf("-") };

type P = [number, number];

export function buildFont(sheets: [Pixels, Pixels], widths: Uint8Array): ArrayBuffer {
  const letters = new Map([...ORDER].map((c, i) => [c.charCodeAt(0), i]));
  for (const [c, i] of Object.entries(EXTRA)) letters.set(c.charCodeAt(0), i);
  const codes = [...letters.keys()].sort((a, b) => a - b);
  const outlines = [[] as P[][], ...codes.map((c) => (c === 32 ? [] : trace(sheets, letters.get(c)!)))];
  const advances = [400, ...codes.map((c) => ((widths[0x40 + letters.get(c)!] ?? 30) + (c === 32 ? -6 : 3)) * K)];
  return assemble(codes, outlines, advances);
}

function trace([a, b]: [Pixels, Pixels], index: number): P[][] {
  const sheet = index % 2 ? b : a;
  const cell = index >> 1;
  const left = (cell % PER_ROW) * CELL_W;
  const top = Math.floor(cell / PER_ROW) * CELL_H;
  /* cover at a pixel of the cell, 0 outside it so that every outline closes */
  const cover = (x: number, y: number) =>
    x < 0 || y < 0 || x >= CELL_W || y >= CELL_H || left + x >= sheet.width || top + y >= sheet.height
      ? 0
      : sheet.rgba[((top + y) * sheet.width + left + x) * 4 + 3]! / 255;
  /* marching squares: every step starts on one side of a square and ends on another, the letter on its left */
  const steps = new Map<string, { to: string; at: P }>();
  const mid = (p: number, q: number) => (0.5 - p) / (q - p);
  for (let y = -1; y < CELL_H; y++) {
    for (let x = -1; x < CELL_W; x++) {
      const [tl, tr, br, bl] = [cover(x, y), cover(x + 1, y), cover(x + 1, y + 1), cover(x, y + 1)];
      const kind = (tl >= 0.5 ? 8 : 0) | (tr >= 0.5 ? 4 : 0) | (br >= 0.5 ? 2 : 0) | (bl >= 0.5 ? 1 : 0);
      if (kind === 0 || kind === 15) continue;
      const side: Record<string, () => { key: string; at: P }> = {
        t: () => ({ key: `h${x},${y}`, at: [x + mid(tl, tr), y] }),
        b: () => ({ key: `h${x},${y + 1}`, at: [x + mid(bl, br), y + 1] }),
        l: () => ({ key: `v${x},${y}`, at: [x, y + mid(tl, bl)] }),
        r: () => ({ key: `v${x + 1},${y}`, at: [x + 1, y + mid(tr, br)] }),
      };
      for (const [from, to] of STEPS[kind]!) {
        const start = side[from!]!();
        steps.set(start.key, { to: side[to!]!().key, at: start.at });
      }
    }
  }
  const loops: P[][] = [];
  while (steps.size) {
    const loop: P[] = [];
    for (let key = steps.keys().next().value; key !== undefined && steps.has(key);) {
      const step = steps.get(key)!;
      steps.delete(key);
      loop.push(step.at);
      key = step.to;
    }
    if (loop.length < 6) continue;
    const half = loop.length >> 1;
    const line = [...thin(loop.slice(0, half + 1)).slice(0, -1), ...thin([...loop.slice(half), loop[0]!]).slice(0, -1)];
    if (line.length >= 3) loops.push(line.map(([x, y]) => [Math.round(x * K), Math.round((BASELINE - y) * K)]));
  }
  return loops;
}

/** Corners inside, as tl 8, tr 4, br 2, bl 1, and the ways the outline crosses the square. */
const STEPS: Record<number, string[]> = {
  1: ["lb"],
  2: ["br"],
  3: ["lr"],
  4: ["rt"],
  5: ["lt", "rb"],
  6: ["bt"],
  7: ["lt"],
  8: ["tl"],
  9: ["tb"],
  10: ["tr", "bl"],
  11: ["tr"],
  12: ["rl"],
  13: ["rb"],
  14: ["bl"],
};

/** Drops points that lie on the line anyway (Douglas-Peucker). */
function thin(line: P[], slack = 0.13): P[] {
  const [a, b] = [line[0]!, line.at(-1)!];
  if (line.length < 3) return line;
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy);
  let far = 0;
  let split = 0;
  line.forEach((p, i) => {
    const away = long > 1e-6 ? Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / long : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (away > far) [far, split] = [away, i];
  });
  return far > slack ? [...thin(line.slice(0, split + 1), slack).slice(0, -1), ...thin(line.slice(split), slack)] : [a, b];
}

/* ---------------------------------------------------------------- the file: tables of big-endian numbers */
const u16 = (...n: number[]) => n.flatMap((v) => [(v >> 8) & 255, v & 255]);
const u32 = (...n: number[]) => n.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const pad = (b: number[]) => [...b, ...Array<number>((4 - (b.length % 4)) % 4).fill(0)];

function glyph(loops: P[][]): { bytes: number[]; box: [number, number, number, number]; points: number } {
  const all = loops.flat();
  if (!all.length) return { bytes: [], box: [0, 0, 0, 0], points: 0 };
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const box: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  let end = -1;
  const delta = (v: number[]) => u16(...v.map((n, i) => n - (v[i - 1] ?? 0)));
  const bytes = [...u16(loops.length, ...box), ...loops.flatMap((l) => u16((end += l.length))), ...u16(0), ...all.map(() => 1), ...delta(xs), ...delta(ys)];
  return { bytes: pad(bytes), box, points: all.length };
}

function assemble(codes: number[], outlines: P[][][], advances: number[]): ArrayBuffer {
  const glyphs = outlines.map(glyph);
  const boxes = glyphs.map((g) => g.box);
  const box = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i]!)));
  let at = 0;
  const loca = u32(0, ...glyphs.map((g) => (at += g.bytes.length)));
  const count = glyphs.length;

  /* cmap format 4: one segment a letter, and the closing one */
  const segments = codes.length + 1;
  const power = 2 ** Math.floor(Math.log2(segments));
  const map = u16(
    4,
    16 + 8 * segments,
    0,
    2 * segments,
    2 * power,
    Math.log2(power),
    2 * (segments - power),
    ...codes,
    0xffff,
    0,
    ...codes,
    0xffff,
    ...codes.map((c, i) => i + 1 - c),
    1,
    ...Array<number>(segments).fill(0),
  );
  const names = ["Spira Menu", "Regular", "Spira Menu", "SpiraMenu"].map((s, i) => ({ id: [1, 2, 4, 6][i]!, text: ascii(s).flatMap((c) => u16(c)) }));
  let offset = 0;
  const name = [
    ...u16(0, names.length, 6 + 12 * names.length),
    ...names.flatMap(({ id, text }) => u16(3, 1, 0x409, id, text.length, (offset += text.length) - text.length)),
    ...names.flatMap((n) => n.text),
  ];
  const average = Math.round(advances.reduce((a, b) => a + b, 0) / count);

  const tables: Record<string, number[]> = {
    "OS/2": [
      ...u16(4, average, 400, 5, 0, 500, 500, 0, 100, 500, 500, 0, 350, 30, 200, 0),
      ...Array<number>(10).fill(0),
      ...u32(1, 0, 0, 0),
      ...ascii("NONE"),
      ...u16(0x40, codes[0]!, codes.at(-1)!, ASCENT, -DESCENT, 0, ASCENT, DESCENT),
      ...u32(1, 0),
      ...u16(400, 560, 0, 32, 0),
    ],
    cmap: [...u16(0, 1, 3, 1), ...u32(12), ...map],
    glyf: glyphs.flatMap((g) => g.bytes),
    head: [...u32(0x10000, 0x10000, 0, 0x5f0f3cf5), ...u16(3, EM), ...u32(0, 0, 0, 0), ...u16(...box, 0, 8, 2, 1, 0)],
    hhea: [...u32(0x10000), ...u16(ASCENT, -DESCENT, 0, Math.max(...advances), box[0]!, 0, box[2]!, 1, 0, 0, 0, 0, 0, 0, 0, count)],
    hmtx: advances.flatMap((a, i) => u16(a, boxes[i]![0])),
    loca,
    maxp: [
      ...u32(0x10000),
      ...u16(count, Math.max(...glyphs.map((g) => g.points)), Math.max(...outlines.map((o) => o.length)), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
    ],
    name,
    post: [...u32(0x30000, 0), ...u16(-90, 40), ...u32(0, 0, 0, 0, 0)],
  };
  const list = Object.entries(tables);
  const top = 2 ** Math.floor(Math.log2(list.length));
  const sum = (b: number[]) => {
    let s = 0;
    for (let i = 0; i < b.length; i += 4) s = (s + (((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0)) >>> 0;
    return s;
  };
  let place = 12 + 16 * list.length;
  const directory = [...u32(0x10000), ...u16(list.length, 16 * top, Math.log2(top), 16 * (list.length - top))];
  const bodies: number[][] = [];
  for (const [tag, body] of list) {
    const whole = pad(body);
    directory.push(...ascii(tag), ...u32(sum(whole), place, body.length));
    bodies.push(whole);
    place += whole.length;
  }
  return Uint8Array.from([directory, ...bodies].flat()).buffer;
}
