import { Bytes, count } from "./bytes.ts";
import { decode, type Letters } from "./text.ts";

/** The game's map files. After Cybranfox's AtlasStep.java (MIT), which says how each part was checked against the game's screen. */

/** A tile of explored ground is 64 pixels of the sheet; 4 pixels are a unit of the region's map, 16 units a tile. */
export const TILE = 64;
export const PX = 4;

export interface Sheet {
  map: number;
  width: number;
  height: number;
  /** How much ink each pixel has, 0 to 128. */
  ink: Uint8Array;
  /** The corner, in the units of the player's place. */
  x0: number;
  z0: number;
}
/** A symbol on an area's map, in units from its sheet's corner. */
export interface Mark {
  map: number;
  group: number;
  index: number;
  type: number;
  /** What it stands for: whether this is explored decides whether the game draws it. */
  sx: number;
  sy: number;
  /** Where it is drawn. */
  dx: number;
  dy: number;
  gate: number;
}
export interface RegionFile {
  sheets: Sheet[];
  marks: Mark[];
}

/** menumap_subNN.bin, "sloc": the sheets of a region's areas and the symbols on them. */
export function readRegion(data: Uint8Array): RegionFile {
  const d = new Bytes(data).need("sloc");
  const table = d.u16(10);
  const n = count(d.u16(table), 64, "sheets");
  const ids = table + d.u16(table + 2);
  const sheets: Sheet[] = [];
  let at = table;
  for (let i = 0; i < n; i++) {
    at = d.find("TIM2", at);
    if (at < 0) throw new Error("a sheet is missing");
    const [size, head, kind] = [d.u32(at + 24), d.u16(at + 28), d.u8(at + 35)];
    const [width, height] = [count(d.u16(at + 36), 4096, "pixels"), count(d.u16(at + 38), 4096, "pixels")];
    if (kind !== 5 || !width || size !== width * height) throw new Error("not a sheet we know");
    const from = at + 16 + head;
    sheets.push({
      map: d.u32(ids + 4 * i) & 0xffff,
      width,
      height,
      ink: d.cut(from, from + size).data,
      x0: 0,
      z0: 0,
    });
    at = from + size;
  }
  for (const sheet of sheets) {
    at = d.find("NPS2", at);
    if (at < 0) throw new Error("a sheet has no place");
    [sheet.x0, sheet.z0] = [d.f32(at + 16), d.f32(at + 20)];
    at += 32;
  }
  return { sheets, marks: readMarks(d, table) };
}

function readMarks(d: Bytes, table: number): Mark[] {
  const n = count(d.u32(16), 64, "areas");
  const starts = Array.from({ length: n }, (_, i) => 16 + d.u16(20 + 2 * i));
  const marks: Mark[] = [];
  starts.forEach((start, i) => {
    const end = starts[i + 1] ?? table;
    const tag = d.find("NAVIICN2", start, end);
    if (tag < 0) return;
    for (let group = 1; group < 10; group++) {
      const rows = count(d.u16(tag + 0xc + 4 * group), 4096, "symbols");
      const first = tag + d.u16(tag + 0xa + 4 * group);
      if (rows && first + 16 * rows > end) throw new Error("symbols reach outside their area");
      for (let index = 0; index < rows; index++) {
        const q = first + 16 * index;
        const type = d.s16(q + 8);
        if (type <= 0 || type >= SYMBOLS) continue;
        marks.push({
          map: d.u16(start),
          group,
          index,
          type,
          sx: d.s16(q),
          sy: d.s16(q + 2),
          dx: d.s16(q + 4),
          dy: d.s16(q + 6),
          gate: d.u16(q + 10),
        });
      }
    }
  });
  return marks;
}

/** Where a region's areas lie, in units. */
export interface Layout {
  places: { map: number; x: number; y: number }[];
  /** x and y are the exit's, lx and ly its name's. */
  exits: {
    x: number;
    y: number;
    lx: number;
    ly: number;
    text: number;
    gate: number;
  }[];
  /** Lines between areas; from an area to itself it is the way out to an exit. */
  links: {
    a: number;
    b: number;
    ax: number;
    ay: number;
    bx: number;
    by: number;
  }[];
}
/** menumap_location.bin, "lmap": one a region, in the order of the files. */
export function readLayouts(data: Uint8Array): Layout[] {
  const d = new Bytes(data).need("lmap");
  return Array.from({ length: d.u8(9) }, (_, i) => {
    let at = d.u16(10 + 2 * i);
    const [places, exits, links] = [d.u8(at), d.u8(at + 1), d.u8(at + 2)];
    at += 4;
    const rows = <T>(n: number, size: number, read: (o: number) => T) => Array.from({ length: n }, () => read((at += size) - size));
    return {
      places: rows(places, 24, (o) => ({
        map: d.u16(o + 12),
        x: d.u16(o),
        y: d.u16(o + 2),
      })),
      exits: rows(exits, 24, (o) => ({
        x: d.s16(o),
        y: d.s16(o + 2),
        lx: d.s16(o + 8),
        ly: d.s16(o + 10),
        text: d.u16(o + 12),
        gate: d.u16(o + 18),
      })),
      links: rows(links, 20, (o) => ({
        a: d.u16(o),
        b: d.u16(o + 2),
        ax: d.u16(o + 4),
        ay: d.u16(o + 6),
        bx: d.u16(o + 12),
        by: d.u16(o + 14),
      })),
    };
  });
}

/** navimapdata.bin: each area's place in the record of explored ground. */
export function readSlots(data: Uint8Array): (number | undefined)[] {
  const d = new Bytes(data).need("NAV");
  return Array.from({ length: count(d.u32(4), 65536, "areas") }, (_, i) => {
    const slot = d.u16(8 + 3 * i) & 0xfff;
    return slot > 0x180 ? undefined : slot;
  });
}

/** Names of the exits, by the number a layout gives. */
export const readExitNames = (texts: ReadonlyMap<number, Uint8Array>, letters: Letters): Map<number, string> =>
  new Map([...texts].flatMap(([id, raw]) => [[id, decode(raw, letters)] as const]).filter((e): e is [number, string] => !!e[1]));

export const SYMBOLS = 29;
export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}
/** loca_8_c.tm2: the game's 29 map symbols, cut from their sheet with their own colours. */
export function readSymbols(data: Uint8Array): Pixels[] {
  const d = new Bytes(data).need("TIM2");
  const [size, head, colours, kind] = [d.u32(24), d.u16(28), d.u16(30), d.u8(35)];
  const [width, height] = [d.u16(36), d.u16(38)];
  if (kind !== 5 || size !== width * height || !d.is(0x40, "eXt\0")) throw new Error("not the symbols we know");
  const ext = 0x40;
  const cuts = ext + d.u16(ext + 0x10) + 8 * 9;
  const banks = ext + d.u16(ext + 0x12);
  const [ink, palette] = [16 + head, 16 + head + size];
  return Array.from({ length: SYMBOLS }, (_, type) => {
    const [x, y, packed] = [d.u16(cuts + 8 * type), d.u16(cuts + 8 * type + 2), d.u32(cuts + 8 * type + 4)];
    const [w, h, pick] = [packed & 0xfff, (packed >>> 12) & 0xfff, packed >>> 24];
    const bank = d.u8(banks + (pick >> 4)) + (pick & 15);
    if (!w || !h || x + w > width || y + h > height || bank * 256 >= colours) throw new Error("a symbol reaches outside its sheet");
    const rgba = new Uint8ClampedArray(4 * w * h);
    for (let i = 0; i < w * h; i++) {
      const c = d.u8(ink + (y + Math.floor(i / w)) * width + x + (i % w));
      const at = palette + bank * 1024 + 4 * ((c & ~24) | ((c & 8) << 1) | ((c & 16) >> 1)); // the PlayStation 2's order of colours
      rgba.set([d.u8(at), d.u8(at + 1), d.u8(at + 2), 2 * d.u8(at + 3)], 4 * i);
    }
    return { width: w, height: h, rgba };
  });
}
