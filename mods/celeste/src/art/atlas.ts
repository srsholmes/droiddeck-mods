import { Reader } from "./reader.ts";

/** Where a picture sits in one of the game's sprite sheets. The sheet leaves out empty edges: `left`, `top` put them back. */
export interface Entry {
  sheet: string;
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  top: number;
  fullW: number;
  fullH: number;
}
export interface Pixels {
  w: number;
  h: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

/** <atlas>.meta: names (lower case, as the game compares them) and places. */
export function readMeta(file: ArrayBuffer): Map<string, Entry> {
  const r = new Reader(file);
  r.i32();
  r.text();
  r.i32();
  const found = new Map<string, Entry>();
  for (let sheets = r.i16(); sheets > 0; sheets--) {
    const sheet = r.text();
    for (let n = r.i16(); n > 0; n--) {
      const name = r.text().replaceAll("\\", "/").toLowerCase();
      const [x, y, w, h, left, top, fullW, fullH] = Array.from({ length: 8 }, () => r.i16()) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      found.set(name, { sheet, x, y, w, h, left: -left, top: -top, fullW, fullH });
    }
  }
  return found;
}

/**
 * Takes the wanted pictures out of a .data sheet: runs of equal pixels, 4096 x 4096 of them. Unpacked whole that is 64 MB,
 * so this keeps one row at a time. `rest` is awaited now and then, to let the page breathe.
 */
export async function unpack(file: ArrayBuffer, wanted: readonly Entry[], rest: () => Promise<void> | undefined): Promise<Pixels[]> {
  const b = new Uint8Array(file);
  const head = new DataView(file);
  const width = head.getInt32(0, true);
  const height = head.getInt32(4, true);
  const seeThrough = b[8] === 1;
  const out = wanted.map((e) => new Uint32Array(e.w * e.h));
  const order = wanted.map((_, i) => i).sort((a, c) => wanted[a]!.y - wanted[c]!.y);
  const lastRow = Math.min(height, Math.max(0, ...wanted.map((e) => e.y + e.h)));
  const row = new Uint32Array(width);
  let active: number[] = [];
  let next = 0;
  let p = 9;
  let y = 0;
  let x = 0;
  const open = () => {
    active = active.filter((i) => wanted[i]!.y + wanted[i]!.h > y);
    while (next < order.length && wanted[order[next]!]!.y <= y) active.push(order[next++]!);
  };
  open();
  while (y < lastRow) {
    if (p >= b.length) throw new RangeError("the sheet ends too early");
    let run = b[p]!;
    let colour = 0;
    if (seeThrough) {
      const a = b[p + 1]!;
      if (a > 0) {
        colour = plain(b[p + 4]!, b[p + 3]!, b[p + 2]!, a);
        p += 5;
      } else p += 2;
    } else {
      colour = plain(b[p + 3]!, b[p + 2]!, b[p + 1]!, 255);
      p += 4;
    }
    while (run > 0 && y < lastRow) {
      const n = Math.min(run, width - x);
      if (active.length) row.fill(colour, x, x + n);
      run -= n;
      x += n;
      if (x < width) break;
      for (const i of active) {
        const e = wanted[i]!;
        out[i]!.set(row.subarray(e.x, e.x + e.w), (y - e.y) * e.w);
      }
      x = 0;
      y++;
      open();
      if (y % 32 === 0) await rest();
    }
  }
  return wanted.map((e, i) => ({ w: e.w, h: e.h, rgba: new Uint8ClampedArray(out[i]!.buffer) }));
}

/** The game keeps colours multiplied by their alpha; a canvas wants them plain. */
function plain(r: number, g: number, b: number, a: number): number {
  if (a < 255) {
    r = Math.min(255, Math.round((r * 255) / a));
    g = Math.min(255, Math.round((g * 255) / a));
    b = Math.min(255, Math.round((b * 255) / a));
  }
  return (r | (g << 8) | (b << 16) | (a << 24)) >>> 0;
}
