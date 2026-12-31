import type { Format } from "@mods/art";
import { Bits, type Matrix, readMatrix, STILL, times } from "./bits.ts";
import { type Painted, readShape, type Shape } from "./shape.ts";
import type { Source } from "./source.ts";

/** A whole sheet of pictures: its blocks lie in the file as they are, without smaller copies. */
export interface Sheet {
  id: number;
  at: number;
  length: number;
  width: number;
  height: number;
  format: Format;
}
/** Where on a sheet a named picture is. */
export interface Cut {
  sheet: Sheet;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Flash {
  /** Everything in the file that has a name. */
  names: ReadonlyMap<string, number>;
  sheets: ReadonlyMap<number, Sheet>;
  /** The picture with this name; undefined when it has none, or is a drawing. */
  picture(name: string): Cut | undefined;
  /** A drawing, in points of its stage. Its colours one above the other; pictures on it are left out. */
  drawing(name: string): Painted[];
  /** The bytes of the fonts by their name, for toTrueType(). */
  fonts: ReadonlyMap<string, Uint8Array>;
}

const TAG = {
  end: 0,
  frame: 1,
  shape: 2,
  shape2: 22,
  place: 26,
  shape3: 32,
  sprite: 39,
  font: 48,
  names: 56,
  sheet: 512,
} as const;
const KEEP: ReadonlySet<number> = new Set([TAG.shape, TAG.shape2, TAG.shape3, TAG.sprite, TAG.font, TAG.names]);
/** Drawings and names are small. What is larger is no such thing. */
const MOST = 8 << 20;

interface Placed {
  id: number;
  matrix: Matrix;
  depth: number;
}

/** What is on the first picture of a clip. */
function readClip(bytes: Uint8Array): Placed[] {
  const r = new Bits(bytes, 4);
  const out: Placed[] = [];
  while (r.at + 2 <= bytes.length) {
    const head = r.u16();
    const [tag, short] = [head >> 6, head & 63];
    const length = short === 63 ? r.u32() : short;
    const next = r.at + length;
    if (tag === TAG.end || tag === TAG.frame) break;
    if (tag === TAG.place) {
      const flags = r.u8();
      const depth = r.u16();
      const id = flags & 2 ? r.u16() : 0;
      const matrix = flags & 4 ? readMatrix(r) : STILL;
      if (id) out.push({ id, matrix, depth });
    }
    r.at = next;
  }
  return out.sort((a, b) => a.depth - b.depth);
}

/**
 * Opens one of the Flash files of the BioShock games. They are not packed, and their pictures are under a number of the
 * engine's own (512) that no other Flash file has. Goes from head to head and keeps only names, drawings and fonts.
 */
export async function openFlash(source: Source): Promise<Flash> {
  const first = await source.read(0, 32);
  if (String.fromCharCode(...first.subarray(0, 3)) !== "FWS") throw new Error("not a plain Flash file");
  const size = new DataView(first.buffer, first.byteOffset).getUint32(4, true);
  const box = first[8]! >> 3;
  let at = 8 + Math.ceil((5 + 4 * box) / 8) + 4;

  const bodies = new Map<number, { tag: number; bytes: Uint8Array }>();
  const names = new Map<string, number>();
  const sheets = new Map<number, Sheet>();
  const fonts = new Map<string, Uint8Array>();
  while (at < size) {
    const head = new Bits(await source.read(at, 16));
    if (head.bytes.length < 2) throw new Error("the file is cut off");
    const code = head.u16();
    const [tag, short] = [code >> 6, code & 63];
    const length = short === 63 ? head.u32() : short;
    const body = at + head.at;
    at = body + length;
    if (tag === TAG.end) break;
    if (tag === TAG.sheet) {
      const [id, width, height, format] = [head.u16(), head.u16(), head.u16(), head.u32()];
      const packed: Format | undefined = format === 0 ? "bc1" : format === 4 ? "bc3" : undefined;
      if (packed)
        sheets.set(id, {
          id,
          at: body + 10,
          length: length - 10,
          width,
          height,
          format: packed,
        });
      continue;
    }
    if (!KEEP.has(tag) || length < 2) continue;
    if (length > MOST) throw new Error("a drawing is larger than any should be");
    const bytes = await source.read(body, length);
    if (bytes.length < length) throw new Error("the file is cut off");
    const r = new Bits(bytes);
    if (tag === TAG.names) {
      for (let n = r.u16(); n > 0; n--) {
        const id = r.u16();
        names.set(r.text(), id);
      }
    } else if (tag === TAG.font) {
      const length = bytes[4] ?? 0;
      fonts.set(String.fromCharCode(...bytes.subarray(5, 5 + length)).replace(/\0.*$/, ""), bytes);
    } else bodies.set(r.u16(), { tag, bytes });
  }

  const shapes = new Map<number, Shape>();
  const shape = (id: number) => {
    const body = bodies.get(id);
    if (!body || body.tag === TAG.sprite) return undefined;
    let s = shapes.get(id);
    if (!s) shapes.set(id, (s = readShape(new Bits(body.bytes, 2), body.tag)));
    return s;
  };
  /** All drawings a name stands for, from the back to the front. */
  function* parts(id: number, matrix: Matrix = STILL, depth = 0): Generator<{ shape: Shape; matrix: Matrix }> {
    const s = shape(id);
    if (s) yield { shape: s, matrix };
    const body = bodies.get(id);
    if (body?.tag !== TAG.sprite || depth > 6) return;
    for (const p of readClip(body.bytes)) yield* parts(p.id, times(matrix, p.matrix), depth + 1);
  }

  return {
    names,
    sheets,
    fonts,
    picture(name) {
      const id = names.get(name);
      if (id === undefined) return undefined;
      for (const { shape } of parts(id)) {
        const found = shape.fills.flatMap((f) =>
          f.kind === "picture" && sheets.has(f.id)
            ? [
                {
                  sheet: sheets.get(f.id)!,
                  scale: Math.hypot(f.matrix[0], f.matrix[1]),
                  matrix: f.matrix,
                },
              ]
            : [],
        );
        // a picture is there in two sizes: the finer one has the smaller scale
        const best = found.sort((a, b) => a.scale - b.scale)[0];
        if (best) return cut(best.sheet, best.matrix, shape);
      }
      return undefined;
    },
    drawing(name) {
      const id = names.get(name);
      return id === undefined ? [] : [...parts(id)].flatMap(({ shape, matrix }) => shape.painted(matrix));
    },
  };
}

function cut(sheet: Sheet, [a, b, c, d, x0, y0]: Matrix, { box }: Shape): Cut | undefined {
  const det = a * d - b * c;
  if (!det) return undefined;
  const corner = (x: number, y: number) => [(d * (x - x0) - c * (y - y0)) / det, (a * (y - y0) - b * (x - x0)) / det] as const;
  const [p, q] = [corner(box.left, box.top), corner(box.right, box.bottom)];
  let [x, y] = [Math.round(Math.min(p[0], q[0])), Math.round(Math.min(p[1], q[1]))];
  let [width, height] = [Math.round(Math.abs(q[0] - p[0])), Math.round(Math.abs(q[1] - p[1]))];
  // Icons not touched since the first release still count on a sheet of half the size
  if (sheet.width === 2048 && width === 64 && height === 64) {
    [x, y, width, height] = [x * 2, y * 2, 128, 128];
  }
  // A sheet repeats itself, and many icons are counted on one of its repeats
  if (x >= sheet.width || x + width <= 0) x = ((x % sheet.width) + sheet.width) % sheet.width;
  if (y >= sheet.height || y + height <= 0) y = ((y % sheet.height) + sheet.height) % sheet.height;
  [x, y] = [Math.max(0, x), Math.max(0, y)];
  if (width < 1 || height < 1) return undefined;
  return {
    sheet,
    x,
    y,
    width: Math.min(width, sheet.width - x),
    height: Math.min(height, sheet.height - y),
  };
}
