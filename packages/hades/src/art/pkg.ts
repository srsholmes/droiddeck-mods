// Reads textures out of a Supergiant ".pkg" file: 32 MiB LZ4 blocks that hold XNB texture atlases.
// Works in a worker, a page and Node. The file is streamed once; one packed and one plain block are kept.

import { lz4Into, unpack } from "@mods/art";

/** Where one picture sits in its atlas, and how it was trimmed from its original size. */
export interface Sprite {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  top: number;
  /** Size before trimming and scaling. */
  ow: number;
  oh: number;
  /** Original pixels per stored pixel. */
  sx: number;
  sy: number;
  /** A smaller copy of a sprite with the same name. */
  mip: boolean;
}
export interface Atlas {
  name: string;
  subs: Sprite[];
}
interface TextureRecord {
  name: string;
  start: number;
  size: number;
}
interface Texture {
  bytes: Uint8Array;
  data: number;
  length: number;
  format: number;
  width: number;
  height: number;
}

const CHUNK = 0x2000000;

// ---------------------------------------------------------------- package records
class Cursor {
  private v: DataView;
  constructor(
    private b: Uint8Array,
    public p: number,
    private end: number,
  ) {
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  }
  need(n: number) {
    if (n < 0 || this.p + n > this.end) throw new RangeError("record runs past its block");
  }
  u8() {
    this.need(1);
    return this.b[this.p++]!;
  }
  i32() {
    this.need(4);
    const x = this.v.getInt32(this.p);
    this.p += 4;
    return x;
  }
  i32le() {
    this.need(4);
    const x = this.v.getInt32(this.p, true);
    this.p += 4;
    return x;
  }
  f32() {
    this.need(4);
    const x = this.v.getFloat32(this.p);
    this.p += 4;
    return x;
  }
  str() {
    const n = this.u8();
    this.need(n);
    let s = "";
    for (let i = 0; i < n; i++) s += String.fromCharCode(this.b[this.p + i]!);
    this.p += n;
    return s;
  }
  v7() {
    let r = 0,
      k = 0,
      x;
    do {
      x = this.u8();
      r |= (x & 127) << k;
      k += 7;
    } while (x & 128);
    return r;
  }
}

function readAtlas(c: Cursor): Sprite[] {
  c.i32();
  let n = c.i32(),
    version = 0;
  if (n === 0x7fb1776b) {
    version = c.i32();
    n = c.i32();
  }
  const subs: Sprite[] = [];
  for (let i = 0; i < n; i++) {
    const s: Sprite = {
      name: c.str(),
      x: c.i32(),
      y: c.i32(),
      w: c.i32(),
      h: c.i32(),
      left: c.i32(),
      top: c.i32(),
      ow: c.i32(),
      oh: c.i32(),
      sx: c.f32(),
      sy: c.f32(),
      mip: false,
    };
    if (version > 0) {
      const f = c.u8();
      if (version > 1) s.mip = (f & 2) !== 0;
    }
    if (version > 2) {
      const h = c.i32();
      c.need(h * 8);
      c.p += h * 8;
    }
    subs.push(s);
  }
  return subs;
}

function readTexture(c: Cursor): TextureRecord {
  const name = c.str(),
    size = c.i32(),
    start = c.p;
  c.need(size);
  c.p += size;
  return { name, start, size };
}

// Walks one plain block. onTexture gets every texture record in it. Returns false after the end-of-file mark.
function walk(bytes: Uint8Array, pos: number, end: number, onAtlas?: (name: string, subs: Sprite[]) => void, onTexture?: (t: TextureRecord) => void): boolean {
  const c = new Cursor(bytes, pos, end);
  while (c.p < end) {
    const code = c.u8();
    if (code === 0xbe) return true;
    if (code === 0xff) return false;
    if (code === 0xad || code === 0xaa) {
      const t = readTexture(c);
      if (code === 0xad && onTexture) onTexture(t);
    } else if (code === 0xde) {
      const subs = readAtlas(c),
        ref = c.u8();
      if (ref === 0xdd) {
        const name = c.str();
        if (onAtlas) onAtlas(name, subs);
      } else {
        const t = readTexture(c);
        if (onAtlas) onAtlas(t.name, subs);
        if (onTexture) onTexture(t);
      }
    } else if (code === 0xee)
      c.str(); // include another package
    else throw new Error("unknown record 0x" + code.toString(16));
  }
  return true;
}

// ---------------------------------------------------------------- the manifest: which sprite is where
export function readManifest(bytes: Uint8Array): Atlas[] {
  const compressed = bytes[0]! === 0x20 || bytes[0]! === 0x40;
  if (bytes[0]! === 0x40) throw new Error("LZF packages are not supported");
  const atlases: Atlas[] = [];
  const add = (name: string, subs: Sprite[]) => atlases.push({ name, subs });
  if (!compressed) {
    walk(bytes, 4, bytes.length, add);
    return atlases;
  }
  let p = 4;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (p + 5 <= bytes.length) {
    const n = view.getInt32(p + 1);
    p += 5;
    const out = new Uint8Array(CHUNK),
      got = lz4Into(bytes.subarray(p, p + n), out);
    p += n;
    if (!walk(out, 0, got, add)) break;
  }
  return atlases;
}

// ---------------------------------------------------------------- textures
function openTexture(bytes: Uint8Array, start: number, size: number): Texture {
  const c = new Cursor(bytes, start, start + size);
  if (String.fromCharCode(...bytes.subarray(start, start + 3)) !== "XNB") throw new Error("not an XNB texture");
  c.p += 4;
  const version = c.u8(),
    flags = c.u8();
  if (flags) throw new Error("compressed XNB is not supported");
  c.p += 4;
  if (version === 5) {
    for (let n = c.v7(); n > 0; n--) {
      const k = c.v7();
      c.need(k + 4);
      c.p += k + 4;
    }
    c.v7();
    c.v7();
  }
  const format = c.i32le(),
    width = c.i32le(),
    height = c.i32le();
  c.i32le();
  const length = c.i32le();
  c.need(length);
  return { bytes, data: c.p, length, format, width, height };
}

function crop(t: Texture, x: number, y: number, w: number, h: number): Uint8ClampedArray {
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > t.width || y + h > t.height || w * h > 5e7) throw new Error("sprite outside its atlas");
  const { bytes: src, width, height } = t;
  const format = t.format === 28 ? "bc7" : t.format === 6 ? "bc3" : undefined;
  if (format) return unpack({ format, data: src.subarray(t.data, t.data + t.length), width, height }, { x, y, width: w, height: h });
  const out = new Uint8ClampedArray(w * h * 4);
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const o = (yy * w + xx) * 4,
        i = (y + yy) * t.width + x + xx;
      if (t.format === 0) {
        const p = t.data + i * 4;
        out[o] = src[p + 2]!;
        out[o + 1] = src[p + 1]!;
        out[o + 2] = src[p]!;
        out[o + 3] = src[p + 3]!;
      } else if (t.format === 12) {
        out[o] = out[o + 1] = out[o + 2] = 255;
        out[o + 3] = src[t.data + i]!;
      } else throw new Error("texture format " + t.format);
    }
  return out;
}

// ---------------------------------------------------------------- one pass over a package
export interface ByteReader {
  read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>;
}

/** Reads the package once and stops after the last wanted texture. onSprite is awaited, so little piles up. Returns the atlases it never met. */
export async function readPackage(
  reader: ByteReader,
  wanted: ReadonlyMap<string, Sprite[]>,
  onSprite: (sprite: Sprite, rgba: Uint8ClampedArray) => void | Promise<void>,
): Promise<string[]> {
  const left = new Set(wanted.keys());
  let head: Uint8Array | undefined,
    hp = 0;
  async function fill(target: Uint8Array, n: number): Promise<number> {
    let at = 0;
    while (at < n) {
      if (!head || hp >= head.length) {
        const r = await reader.read();
        if (r.done || !r.value) return at;
        head = r.value;
        hp = 0;
      }
      const k = Math.min(n - at, head.length - hp);
      target.set(head.subarray(hp, hp + k), at);
      hp += k;
      at += k;
    }
    return at;
  }
  const h4 = new Uint8Array(4),
    h5 = new Uint8Array(5);
  if ((await fill(h4, 4)) !== 4) throw new Error("empty package");
  if (h4[0]! !== 0x20 || h4[3]! !== 7) throw new Error("not an LZ4 version 7 package");
  let packed = new Uint8Array(0);
  const plain = new Uint8Array(CHUNK);
  while (left.size && (await fill(h5, 5)) === 5) {
    const n = new DataView(h5.buffer).getInt32(1);
    if (n <= 0 || n > CHUNK * 1.01) throw new Error("bad block size");
    if (packed.length < n) packed = new Uint8Array(Math.min((CHUNK * 1.01) | 0, Math.ceil(n * 1.1)));
    if ((await fill(packed, n)) !== n) throw new Error("package is cut short");
    const found: TextureRecord[] = [];
    const more = walk(plain, 0, lz4Into(packed.subarray(0, n), plain), undefined, (t) => {
      if (left.has(t.name)) found.push(t);
    });
    for (const t of found) {
      const texture = openTexture(plain, t.start, t.size);
      for (const s of wanted.get(t.name)!) await onSprite(s, crop(texture, s.x, s.y, s.w, s.h));
      left.delete(t.name);
    }
    if (!more) break;
  }
  return [...left];
}
