import type { Bytes } from "./bytes.ts";
import type { Scene } from "./scene.ts";

export interface Tile {
  /** Top left corner on the painting, from its middle. */
  x: number;
  y: number;
  /** Where its 16x16 pixels are on the page. */
  sx: number;
  sy: number;
  page: number;
  palette: number;
  /** 0 for the back layer. */
  layer: number;
}

export interface Painting {
  width: number;
  height: number;
  /** Red, green, blue, alpha. */
  pixels: Uint8ClampedArray<ArrayBuffer>;
  /** Where its middle lies, seen from the middle the game counts from. Not 0 when one side was cut more than the other. */
  x: number;
  y: number;
}

const TILE = 52;

/** The painting's size and tiles, back to front, without glows and without the later frames of moving parts. */
export function readTiles(b: Bytes): { width: number; height: number; tiles: Tile[] } {
  const back = b.indexOf("BACK");
  if (back < 0) throw new Error("no painting in this scene");
  const width = b.u16(back + 4);
  const height = b.u16(back + 6);
  if (!width || !height || width > 4096 || height > 4096) throw new Error("the painting's size makes no sense");
  const read = (at: number, count: number, layer: number) =>
    Array.from({ length: count }, (_, i) => {
      const t = at + TILE * i;
      return {
        tile: { x: b.s16(t), y: b.s16(t + 2), sx: b.u16(t + 8), sy: b.u16(t + 10), palette: b.u16(t + 20), page: b.u16(t + 30), layer },
        depth: b.u16(t + 22),
        frame: b.u8(t + 25),
        glow: b.u8(t + 26),
      };
    });
  const count = b.u16(back + 8);
  const first = back + 16;
  const tiles = read(first, count, 0).map((t) => t.tile);
  const next = first - 2 + TILE * count;
  if (b.u8(next + 2) === 1) {
    const front = read(next + 29, b.u16(next + 7), 1).filter((t) => !t.glow && t.frame <= 1);
    front.sort((p, q) => q.depth - p.depth);
    tiles.push(...front.map((t) => t.tile));
  }
  return { width, height, tiles };
}

interface Page {
  at: number;
  /** 1: numbers into a palette. 2: colours. */
  depth: number;
}

function readPages(b: Bytes): (Page | undefined)[] {
  let at = b.indexOf("TEXTURE", b.indexOf("BACK"));
  if (at < 0) throw new Error("no pictures in this scene");
  at += 7;
  const pages: (Page | undefined)[] = [];
  for (let i = 0; i < 42; i++) {
    const there = b.u16(at);
    at += 2;
    if (!there) {
      pages.push(undefined);
      continue;
    }
    const depth = b.u16(at + 2);
    pages.push({ at: at + 4, depth });
    at += 4 + 65536 * depth;
  }
  return pages;
}

/**
 * Leaves out the filler around the art. A widescreen mod (Cosmos Limit Break) adds tiles on both sides, with the picture
 * in files of its own and only one flat colour here. Filler is a flat tile that sticks out of the painting's own size,
 * and an outer row or column that is all one flat colour.
 */
function withoutFiller(b: Bytes, pages: (Page | undefined)[], tiles: Tile[], width: number, height: number): Tile[] {
  /** The one colour of a tile, or nothing when there is a picture on it. */
  const flat = (t: Tile): string | undefined => {
    const page = pages[t.page];
    if (!page || t.sx > 240 || t.sy > 240) return undefined;
    const at = (i: number) => (page.depth === 2 ? b.u16(page.at + 2 * i) : b.u8(page.at + i));
    const start = t.sy * 256 + t.sx;
    const first = at(start);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (at(start + y * 256 + x) !== first) return undefined;
    return `${page.depth} ${t.palette} ${first}`;
  };
  const left = -(width >> 1);
  const top = -(height >> 1);
  const sticksOut = (t: Tile) => t.x < left || t.y < top || t.x + 16 > left + width || t.y + 16 > top + height;
  const visible = (t: Tile) => t.x + 16 > left && t.y + 16 > top && t.x < left + width && t.y < top + height;
  const kept = tiles.filter((t) => visible(t) && !(sticksOut(t) && flat(t)));
  const front = kept.filter((t) => t.layer);
  let back = kept.filter((t) => !t.layer);
  for (let before = -1; before !== back.length;) {
    before = back.length;
    for (const [axis, outer] of [
      ["x", Math.min],
      ["x", Math.max],
      ["y", Math.min],
      ["y", Math.max],
    ] as const) {
      const edge = back.reduce((v, t) => outer(v, t[axis]), back[0]?.[axis] ?? 0);
      const line = back.filter((t) => t[axis] === edge);
      const colour = line[0] && flat(line[0]);
      if (!colour || line.some((t) => flat(t) !== colour) || front.some((t) => Math.abs(t[axis] - edge) < 16)) continue;
      back = back.filter((t) => t[axis] !== edge);
    }
  }
  return back.length ? [...back, ...front] : kept; // a scene of one colour all over stays
}

/** Paints the scene from the game's own pieces (original art, 320x240 scale), cut to what is painted. Throws when the file is broken. */
export function paint(scene: Scene): Painting {
  const b = scene.sections.get(8);
  const colours = scene.sections.get(3);
  if (!b || !colours) throw new Error("the painting is missing");
  const { width, height, tiles } = readTiles(b);
  const pages = readPages(b);
  /** Per palette: whether its colour 0 is see-through. */
  const flags = b.indexOf("PALETTE") + 7;
  const paletteCount = (colours.length - 12) >> 9;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (const t of withoutFiller(b, pages, tiles, width, height)) {
    const page = pages[t.page];
    if (!page || t.sx > 240 || t.sy > 240) continue;
    const clear0 = t.layer > 0 && (t.palette >= 20 || b.u8(flags + t.palette) === 1);
    const left = t.x + (width >> 1);
    const top = t.y + (height >> 1);
    for (let y = 0; y < 16; y++) {
      const py = top + y;
      if (py < 0 || py >= height) continue;
      for (let x = 0; x < 16; x++) {
        const px = left + x;
        if (px < 0 || px >= width) continue;
        const from = (t.sy + y) * 256 + t.sx + x;
        let c: number;
        if (page.depth === 2) {
          c = b.u16(page.at + 2 * from);
          if (t.layer && !c) continue;
        } else {
          const n = b.u8(page.at + from);
          if ((n === 0 && clear0) || t.palette >= paletteCount) continue;
          c = colours.u16(12 + 512 * t.palette + 2 * n);
          if (!c && (t.layer || n === 0)) continue;
        }
        const o = (py * width + px) * 4;
        pixels[o] = ((c & 31) * 255) / 31;
        pixels[o + 1] = (((c >> 5) & 31) * 255) / 31;
        pixels[o + 2] = (((c >> 10) & 31) * 255) / 31;
        pixels[o + 3] = 255;
      }
    }
  }
  const area = paintedArea(pixels, width, height);
  fillSpecks(pixels, width, height);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  return cut(pixels, width, height, area);
}

interface Area {
  left: number;
  top: number;
  /** First column and row that are not in it any more. */
  right: number;
  bottom: number;
}

function paintedArea(pixels: Uint8ClampedArray, width: number, height: number): Area {
  const area = { left: width, top: height, right: 0, bottom: 0 };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!pixels[(y * width + x) * 4 + 3]) continue;
      area.left = Math.min(area.left, x);
      area.right = Math.max(area.right, x + 1);
      area.top = Math.min(area.top, y);
      area.bottom = y + 1;
    }
  return area.bottom ? area : { left: 0, top: 0, right: width, bottom: height };
}

function cut(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number, { left, top, right, bottom }: Area): Painting {
  const w = right - left;
  const h = bottom - top;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((top + y) * width + left) * 4;
    out.set(pixels.subarray(from, from + w * 4), y * w * 4);
  }
  return { width: w, height: h, pixels: out, x: left + w / 2 - (width >> 1), y: top + h / 2 - (height >> 1) };
}

/** The back layer has pinholes that the game covers with moving parts. Small ones take the colour around them; real black stays. */
function fillSpecks(pixels: Uint8ClampedArray, width: number, height: number) {
  let holes: number[] = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (!pixels[(y * width + x) * 4 + 3]) holes.push(y * width + x);
  const around = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
  for (let pass = 0; pass < 6 && holes.length; pass++) {
    const filled: [number, number, number, number][] = [];
    const left: number[] = [];
    for (const at of holes) {
      let n = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (const d of around) {
        const o = (at + d) * 4;
        if (!pixels[o + 3]) continue;
        n++;
        r += pixels[o]!;
        g += pixels[o + 1]!;
        b += pixels[o + 2]!;
      }
      if (n >= 5) filled.push([at, r / n, g / n, b / n]);
      else left.push(at);
    }
    if (!filled.length) return;
    for (const [at, r, g, b] of filled) pixels.set([r, g, b, 255], at * 4);
    holes = left;
  }
}
