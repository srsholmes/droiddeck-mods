import type { Sheet } from "./gif.ts";
import { Reader } from "./reader.ts";

/** A piece of a sheet. */
export interface Frame {
  sheet: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The animations of one of the game's sprite files, by their place in it. */
export function readFrames(data: Uint8Array): Frame[][] {
  const r = new Reader(data);
  r.expect("SPR\0");
  r.u32();
  for (let n = r.u8(); n; n--) r.text();
  const boxes = r.u8();
  for (let n = boxes; n; n--) r.text();
  return Array.from({ length: r.u16() }, () => {
    r.text();
    const count = r.u16();
    r.bytes(4);
    return Array.from({ length: count }, () => {
      const sheet = r.u8();
      r.bytes(4);
      const [x, y, width, height] = [r.u16(), r.u16(), r.u16(), r.u16()];
      r.bytes(4 + 8 * boxes);
      return { sheet, x, y, width, height };
    });
  });
}

/** The points of a piece. Colour 0 is see-through in all of the game's sheets. */
export function cut({ width, height, palette, pixels }: Sheet, f: Frame): Uint8ClampedArray<ArrayBuffer> {
  if (!f.width || !f.height || f.x + f.width > width || f.y + f.height > height) throw new Error("a piece outside its sheet");
  const out = new Uint8ClampedArray(4 * f.width * f.height);
  for (let y = 0; y < f.height; y++)
    for (let x = 0; x < f.width; x++) {
      const c = pixels[(f.y + y) * width + f.x + x]!;
      if (c) out.set([palette[3 * c]!, palette[3 * c + 1]!, palette[3 * c + 2]!, 255], 4 * (y * f.width + x));
    }
  return out;
}
