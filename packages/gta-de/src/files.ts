/** Readers for map.bin and art.bin, which native/assets.c writes. All numbers are little-endian. */

export interface Run {
  /** Index into colours, -1 when unknown. */
  colour: number;
  /** Height of these shapes: higher ones are drawn over lower ones. */
  level: number;
  /** Corners of triangles, three each: indexes of points. */
  corners: Uint16Array | Uint32Array;
}
export interface Piece {
  /** x, y, x, y ... in decimetres. */
  points: Int16Array;
  runs: Run[];
  /** minX, minY, maxX, maxY in decimetres. */
  box: [number, number, number, number];
}
export interface MapFile {
  /** Name such as "MI_Green_01" and sRGB colour. */
  colours: { name: string; css: string; rgb: [number, number, number] }[];
  pieces: Piece[];
}

/** The road network the game's own radar uses. */
export interface Roads {
  /** Metres. */
  places: { x: number; y: number; z: number; water: boolean; /** Closed for traffic: alleys, drives, car parks. */ off: boolean }[];
  /** Every way between two places once, with its lanes there and back. */
  ways: { from: number; to: number; there: number; back: number }[];
}

function reader(bytes: ArrayBuffer, magic: string, what: string, newest = 1) {
  const view = new DataView(bytes);
  if (bytes.byteLength < 24 || text(bytes, 0, 8) !== magic) throw new Error(`${what} is not ready`);
  const format = view.getUint32(8, true);
  if (format < 1 || format > newest) throw new Error(`${what} is from another version of the helper`);
  return { view, at: 20 };
}
function text(bytes: ArrayBuffer, at: number, n: number): string {
  const s = String.fromCharCode(...new Uint8Array(bytes, at, n));
  const end = s.indexOf("\0");
  return end < 0 ? s : s.slice(0, end);
}
const srgb = (v: number) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/**
 * A few blocks of the San Andreas map have a big plate of ground far above everything else, where it would cover the
 * streets. Such a plate goes to the bottom. Small things that stand high, such as roofs, stay.
 */
const LOOSE = 150;
const BIG = 0.15;
export function settle(runs: Run[], points: Int16Array, [x0, y0, x1, y1]: Piece["box"]): Run[] {
  const levels = [...new Set(runs.map((r) => r.level))].sort((a, b) => a - b);
  const top = levels.at(-1);
  const next = levels.at(-2);
  if (top === undefined || next === undefined || top - next < LOOSE) return runs;
  return runs.map((r) => (r.level === top && area(r, points) > BIG * (x1 - x0) * (y1 - y0) ? { ...r, level: levels[0]! - 1 } : r));
}
function area({ corners: c }: Run, p: Int16Array): number {
  let twice = 0;
  for (let i = 0; i < c.length; i += 3) {
    const [a, b, d] = [c[i]! * 2, c[i + 1]! * 2, c[i + 2]! * 2];
    twice += Math.abs((p[b]! - p[a]!) * (p[d + 1]! - p[a + 1]!) - (p[d]! - p[a]!) * (p[b + 1]! - p[a + 1]!));
  }
  return twice / 2;
}

export function readMap(bytes: ArrayBuffer): MapFile {
  const r = reader(bytes, "GTADEMAP", "map.bin");
  const u32 = () => ((r.at += 4), r.view.getUint32(r.at - 4, true));
  const colours: MapFile["colours"] = [];
  for (let n = u32(); n--; r.at += 64) {
    const f = (i: number) => srgb(r.view.getFloat32(r.at + 48 + 4 * i, true));
    const rgb: [number, number, number] = [f(0), f(1), f(2)];
    colours.push({ name: text(bytes, r.at, 48), css: `rgb(${rgb.join(" ")})`, rgb });
  }
  const pieces: Piece[] = [];
  for (let n = u32(); n--;) {
    const count = u32();
    const heads = Array.from(
      { length: u32() },
      () => ((r.at += 8), { colour: r.view.getInt16(r.at - 8, true), level: r.view.getInt16(r.at - 6, true), n: r.view.getUint32(r.at - 4, true) }),
    );
    const points = new Int16Array(bytes.slice(r.at, (r.at += 4 * count)));
    const wide = count > 65535 ? 4 : 2;
    const runs = heads.map(({ colour, level, n }) => {
      const part = bytes.slice(r.at, (r.at += wide * n));
      return { colour, level, corners: wide === 4 ? new Uint32Array(part) : new Uint16Array(part) };
    });
    if (r.at > bytes.byteLength || points.length !== 2 * count) throw new Error("map.bin is cut short");
    const box: Piece["box"] = [32767, 32767, -32768, -32768];
    for (let i = 0; i < points.length; i += 2) {
      const [x, y] = [points[i]!, points[i + 1]!];
      if (x < box[0]) box[0] = x;
      if (y < box[1]) box[1] = y;
      if (x > box[2]) box[2] = x;
      if (y > box[3]) box[3] = y;
    }
    pieces.push({ points, runs: settle(runs, points, box), box });
  }
  return { colours, pieces };
}

export type Kind = "bgra" | "dxt1" | "dxt5" | "ink" | "raw";
const KINDS: readonly Kind[] = ["bgra", "dxt1", "dxt5", "ink", "raw"];
export interface Picture {
  kind: Kind;
  width: number;
  height: number;
  data: Uint8Array;
}

/** Everything in art.bin by its name, such as "T_radar_police_BC" or "BankGothicMdBT.ufont". Nothing is decoded yet. */
export function readArt(bytes: ArrayBuffer): Map<string, Picture> {
  const r = reader(bytes, "GTADEART", "art.bin", 3);
  const found = new Map<string, Picture>();
  let n = r.view.getUint32(r.at, true);
  for (r.at += 4; n--;) {
    const [ln, kind, width, height] = [0, 2, 4, 6].map((o) => r.view.getUint16(r.at + o, true)) as [number, number, number, number];
    const size = r.view.getUint32(r.at + 8, true);
    const name = text(bytes, r.at + 12, ln);
    r.at += 12 + ln;
    if (r.at + size > bytes.byteLength || !KINDS[kind]) throw new Error("art.bin is cut short");
    found.set(name, { kind: KINDS[kind], width, height, data: new Uint8Array(bytes, r.at, size) });
    r.at += size;
  }
  return found;
}

/** The entry "roads" of art.bin, or "paths": the footpaths, which have no lanes. */
export function readRoads(data: Uint8Array): Roads {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const n = view.getUint32(0, true);
  const m = view.getUint32(4, true);
  if (data.byteLength !== 8 + 8 * n + 6 * m) throw new Error("the roads are cut short");
  const places = Array.from({ length: n }, (_, i) => {
    const at = 8 + 8 * i;
    const flags = view.getUint16(at + 6, true);
    return {
      x: view.getInt16(at, true) / 10,
      y: view.getInt16(at + 2, true) / 10,
      z: view.getInt16(at + 4, true) / 10,
      water: (flags & 1) > 0,
      off: (flags & 2) > 0,
    };
  });
  const ways = Array.from({ length: m }, (_, i) => {
    const at = 8 + 8 * n + 6 * i;
    return { from: view.getUint16(at, true), to: view.getUint16(at + 2, true), there: data[at + 4]!, back: data[at + 5]! };
  });
  if (ways.some((w) => w.from >= n || w.to >= n)) throw new Error("the roads lead nowhere");
  return { places, ways };
}

/** Points of a picture, red green blue alpha. */
export function pixels({ kind, width, height, data }: Picture): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4);
  if (kind === "bgra")
    for (let i = 0; i < out.length; i += 4) ((out[i] = data[i + 2]!), (out[i + 1] = data[i + 1]!), (out[i + 2] = data[i]!), (out[i + 3] = data[i + 3]!));
  else if (kind === "ink")
    for (let i = 0; i < width * height; i++) ((out[4 * i] = out[4 * i + 1] = out[4 * i + 2] = (data[i]! >> 4) * 17), (out[4 * i + 3] = (data[i]! & 15) * 17));
  else if (kind === "dxt1" || kind === "dxt5") blocks(out, width, height, data, kind === "dxt5");
  else throw new Error("not a picture");
  return out;
}

function blocks(out: Uint8ClampedArray, width: number, height: number, d: Uint8Array, five: boolean) {
  const c = new Uint8Array(16);
  const a = new Uint8Array(8);
  let at = 0;
  for (let by = 0; by < height; by += 4)
    for (let bx = 0; bx < width; bx += 4) {
      let bits = 0;
      if (five) {
        a[0] = d[at]!;
        a[1] = d[at + 1]!;
        const wide = a[0] > a[1];
        for (let i = 1; i < (wide ? 7 : 5); i++) a[i + 1] = wide ? ((7 - i) * a[0] + i * a[1]) / 7 : ((5 - i) * a[0] + i * a[1]) / 5;
        if (!wide) ((a[6] = 0), (a[7] = 255));
        at += 8;
      }
      const [p, q] = [d[at]! | (d[at + 1]! << 8), d[at + 2]! | (d[at + 3]! << 8)];
      for (const [i, v] of [p, q].entries())
        ((c[4 * i] = ((v >> 11) * 255) / 31), (c[4 * i + 1] = (((v >> 5) & 63) * 255) / 63), (c[4 * i + 2] = ((v & 31) * 255) / 31), (c[4 * i + 3] = 255));
      const four = five || p > q;
      for (let i = 0; i < 3; i++)
        ((c[8 + i] = four ? (2 * c[i]! + c[4 + i]!) / 3 : (c[i]! + c[4 + i]!) / 2), (c[12 + i] = four ? (c[i]! + 2 * c[4 + i]!) / 3 : 0));
      c[11] = 255;
      c[15] = four ? 255 : 0;
      for (let y = 0; y < 4; y++) {
        const row = d[at + 4 + y]!;
        for (let x = 0; x < 4; x++, bits += 3) {
          if (bx + x >= width || by + y >= height) continue;
          const o = ((by + y) * width + bx + x) * 4;
          const k = ((row >> (2 * x)) & 3) * 4;
          ((out[o] = c[k]!), (out[o + 1] = c[k + 1]!), (out[o + 2] = c[k + 2]!));
          const b = at - 6 + (bits >> 3);
          out[o + 3] = five ? a[((d[b]! | ((bits >> 3 < 5 ? d[b + 1]! : 0) << 8)) >> (bits & 7)) & 7]! : c[k + 3]!;
        }
      }
      at += 8;
    }
}
