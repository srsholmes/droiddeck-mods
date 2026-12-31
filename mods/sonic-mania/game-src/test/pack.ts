// A made-up Data.rsdk with an invented zone, laid out and scrambled as the game's own (game-src/pack.c reads it).
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";

const md5 = (data: string | Uint8Array) => createHash("md5").update(data).digest();
const swapped = (h: Buffer) => Buffer.from(h).swap32();

class Writer {
  private readonly parts: Buffer[] = [];
  bytes(b: Uint8Array | string) {
    this.parts.push(Buffer.from(b as string));
    return this;
  }
  u8 = (n: number) => this.bytes(Buffer.of(n & 255));
  u16 = (n: number) => this.u8(n).u8(n >> 8);
  u32 = (n: number): Writer => this.u16(n & 0xffff).u16(n >>> 16);
  /** Length first, with the closing 0 that the game's strings have. */
  text = (s: string) => this.u8(s.length + 1).bytes(`${s}\0`);
  /** Sizes, then zlib. */
  packed(data: Uint8Array) {
    const z = deflateSync(data);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return this.u32(z.length + 4)
      .bytes(size)
      .bytes(z);
  }
  done = () => Buffer.concat(this.parts);
}

/** Scrambles a file under its name, the inverse of what the game does. */
function scramble(plain: Buffer, name: string): Buffer {
  const a = swapped(md5(name.toUpperCase()));
  const z = swapped(md5(String(plain.length)));
  let no = (plain.length >> 2) & 0x7f;
  let [at, bt, swap] = [0, 8, false];
  return plain.map((byte) => {
    let x = byte ^ a[at++]!;
    if (swap) x = ((x << 4) | (x >> 4)) & 255;
    x ^= no ^ z[bt++]!;
    if (at <= 15) {
      if (bt > 12) [bt, swap] = [0, !swap];
    } else if (bt <= 8) [at, swap] = [0, !swap];
    else {
      no = (no + 2) & 0x7f;
      [at, bt] = swap ? [no % 7, (no % 12) + 2] : [(no % 12) + 3, no % 7];
      swap = !swap;
    }
    return x;
  }) as Buffer;
}

/** @param plain names of files that are not scrambled, as some of the game's are not */
export function makePack(files: Record<string, Buffer>, plain: readonly string[] = []): Buffer {
  const names = Object.keys(files);
  const head = new Writer().bytes("RSDKv5").u16(names.length);
  const bodies: Buffer[] = [];
  let at = 8 + 24 * names.length;
  for (const name of names) {
    const open = plain.includes(name);
    const body = open ? files[name]! : scramble(files[name]!, name);
    head
      .bytes(swapped(md5(name.toLowerCase())))
      .u32(at)
      .u32((body.length | (open ? 0 : 0x80000000)) >>> 0);
    bodies.push(body);
    at += body.length;
  }
  return Buffer.concat([head.done(), ...bodies]);
}

export interface SceneName {
  category: string;
  name: string;
  folder: string;
  id: string;
  filter: number;
}
type Colour = readonly [number, number, number];
/** Bank 0 of a palette: rows of 16 colours by their number. The other seven are empty. */
function palette(w: Writer, rows: Record<number, readonly Colour[]>) {
  const numbers = Object.keys(rows).map(Number);
  w.u16(numbers.reduce((mask, r) => mask | (1 << r), 0));
  for (const r of numbers) w.bytes(Buffer.from(Array.from({ length: 16 }, (_, i) => rows[r]![i] ?? [0, 0, 0]).flat()));
  for (let bank = 1; bank < 8; bank++) w.u16(0);
}
export function gameConfig(scenes: readonly SceneName[], classes: readonly string[], rows: Record<number, readonly Colour[]> = {}): Buffer {
  const w = new Writer().bytes("CFG\0").text("Made Up").text("For a test").text("1.0").u8(0).u16(0).u8(classes.length);
  for (const c of classes) w.text(c);
  palette(w, rows);
  w.u8(1).text("Global/Beep.wav").u8(1);
  const categories = [...new Set(scenes.map((s) => s.category))];
  w.u16(scenes.length).u8(categories.length);
  for (const c of categories) {
    const own = scenes.filter((s) => s.category === c);
    w.text(c).u8(own.length);
    for (const s of own) w.text(s.name).text(s.folder).text(s.id).u8(s.filter);
  }
  return w.u8(0).done();
}
export function stageConfig(classes: readonly string[], rows: Record<number, readonly Colour[]> = {}, global = true): Buffer {
  const w = new Writer()
    .bytes("CFG\0")
    .u8(global ? 1 : 0)
    .u8(classes.length);
  for (const c of classes) w.text(c);
  palette(w, rows);
  return w.u8(0).done();
}

export interface Placed {
  cls: string;
  slot: number;
  x: number;
  y: number;
  id?: number;
  filter?: number;
  /** A text as well, to see that it is stepped over. */
  note?: string;
}
export interface Layer {
  name: string;
  w: number;
  h: number;
  /** Tile numbers with their flip bits, row by row; 0xffff is empty. */
  tiles: Uint16Array;
}
export function sceneFile(layers: readonly Layer[], things: readonly Placed[]): Buffer {
  const w = new Writer().bytes("SCN\0").bytes(Buffer.alloc(16)).u8(3).bytes(Buffer.alloc(4)).u8(layers.length);
  for (const l of layers) {
    w.u8(1).text(l.name).u8(0).u8(1).u16(l.w).u16(l.h).u16(0x100).u16(0).u16(1).u16(0x100).u16(0).u8(0).u8(0);
    w.packed(Buffer.alloc(l.h * 16)).packed(new Uint8Array(l.tiles.buffer, l.tiles.byteOffset, l.tiles.byteLength));
  }
  const classes = [...new Set(things.map((t) => t.cls))];
  w.u8(classes.length);
  for (const cls of classes) {
    const own = things.filter((t) => t.cls === cls);
    w.bytes(md5(cls)).u8(4).bytes(md5("filter")).u8(0).bytes(md5("id")).u8(6).bytes(md5("note")).u8(8).u16(own.length);
    for (const t of own) {
      w.u16(t.slot)
        .u32(t.x * 65536)
        .u32(t.y * 65536)
        .u8(t.filter ?? 0xff)
        .u32(t.id ?? 0)
        .u16((t.note ?? "").length);
      w.bytes(Buffer.from(t.note ?? "", "utf16le"));
    }
  }
  return w.done();
}

/** A picture with the numbers of its colours, packed as GIFs are. */
export function gif(width: number, height: number, colours: readonly Colour[], pixels: Uint8Array): Buffer {
  const w = new Writer().bytes("GIF89a").u16(width).u16(height).u8(0xf7).u8(0).u8(0);
  w.bytes(Buffer.from(Array.from({ length: 256 }, (_, i) => colours[i] ?? [0, 0, 0]).flat()));
  w.u8(0x2c).u16(0).u16(0).u16(width).u16(height).u8(0).u8(8);
  const out: number[] = [];
  let [hold, held, wide] = [0, 0, 9];
  const put = (code: number) => {
    for (hold |= code << held, held += wide; held >= 8; hold >>>= 8, held -= 8) out.push(hold & 255);
  };
  let runs = new Map<number, number>();
  let next = 258;
  put(256);
  let run = pixels[0]!;
  for (const p of pixels.subarray(1)) {
    const longer = runs.get((run << 8) | p);
    if (longer !== undefined) {
      run = longer;
      continue;
    }
    put(run);
    if (next === 4096) {
      put(256);
      [runs, next, wide] = [new Map(), 258, 9];
    } else {
      if (next === 1 << wide) wide++;
      runs.set((run << 8) | p, next++);
    }
    run = p;
  }
  put(run);
  put(257);
  if (held) out.push(hold & 255);
  for (let i = 0; i < out.length; i += 255) w.u8(Math.min(255, out.length - i)).bytes(Buffer.from(out.slice(i, i + 255)));
  return w.u8(0).u8(0x3b).done();
}

/** A sprite file: for each animation its frames, as [x, y, width, height] on the first sheet. */
export function sprites(animations: readonly (readonly (readonly [number, number, number, number])[])[]): Buffer {
  const w = new Writer().bytes("SPR\0").u32(animations.flat().length).u8(1).text("Made/Up.gif").u8(1).text("Hitbox");
  w.u16(animations.length);
  for (const frames of animations) {
    w.text("Some").u16(frames.length).u16(1).u8(0).u8(0);
    for (const f of frames) {
      w.u8(0).u16(4).u16(0);
      for (const n of f) w.u16(n);
      w.u16(0).u16(0).bytes(Buffer.alloc(8));
    }
  }
  return w.done();
}

/** What the helper makes of the game's files for the page (game.c, bundle()). */
export function bundled(number: number, parts: Record<string, Uint8Array>): Buffer {
  const names = Object.keys(parts);
  const w = new Writer().bytes("SMDS").u32(number).u32(names.length);
  let at = 12 + 32 * names.length;
  for (const name of names) {
    w.bytes(Buffer.from(name.padEnd(24, "\0")))
      .u32(at)
      .u32(parts[name]!.length);
    at += parts[name]!.length;
  }
  for (const name of names) w.bytes(parts[name]!);
  return w.done();
}
