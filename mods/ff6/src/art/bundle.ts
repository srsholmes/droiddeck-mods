import { lz4 } from "@mods/art";

/** Reads the parts of Unity 2019.4 asset bundles a page needs: texts and uncompressed pictures. Knows nothing about any game. */

const CLASS_TEXTURE = 28;
const CLASS_TEXT = 49;
const CLASS_BUNDLE = 142;
const FORMAT_RGB24 = 3;
const FORMAT_RGBA32 = 4;

export interface Picture {
  width: number;
  height: number;
  /** Width x height x 4, in the order Unity stores the rows: bottom row first for ordinary pictures. */
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

export interface Bundle {
  /** Paths inside the bundle, as the game's makers named them. */
  paths: string[];
  text(path: string): string;
  picture(path: string): Picture;
}

/** A cursor over bytes. DataView throws on any read outside, so a damaged file ends in an error, not in nonsense. */
class Reader {
  pos = 0;
  private readonly view: DataView;
  constructor(
    readonly bytes: Uint8Array,
    private readonly little: boolean,
  ) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  private step(n: number) {
    const at = this.pos;
    this.pos += n;
    return at;
  }
  u8 = () => this.view.getUint8(this.step(1));
  u16 = () => this.view.getUint16(this.step(2), this.little);
  u32 = () => this.view.getUint32(this.step(4), this.little);
  i32 = () => this.view.getInt32(this.step(4), this.little);
  i64 = () => this.view.getBigInt64(this.step(8), this.little);
  /** An offset or size: must be a whole number we can address. */
  size64 = () => {
    const n = Number(this.i64());
    if (!Number.isSafeInteger(n) || n < 0) throw new Error("size out of range");
    return n;
  };
  /** A count of things that take at least `each` bytes, checked against what is left. */
  count = (each = 1) => {
    const n = this.u32();
    if (n * each > this.bytes.length - this.pos) throw new Error("count out of range");
    return n;
  };
  take(n: number) {
    if (n < 0 || this.pos + n > this.bytes.length) throw new Error("read past the end");
    const at = this.step(n);
    return this.bytes.subarray(at, at + n);
  }
  align(n: number) {
    this.pos = Math.ceil(this.pos / n) * n;
  }
  cstr() {
    const end = this.bytes.indexOf(0, this.pos);
    if (end < 0) throw new Error("text without an end");
    const s = utf8.decode(this.bytes.subarray(this.pos, end));
    this.pos = end + 1;
    return s;
  }
  /** Unity's own strings: length, bytes, padding to 4. */
  str() {
    const s = utf8.decode(this.take(this.count()));
    this.align(4);
    return s;
  }
}

const utf8 = new TextDecoder();

interface Block {
  packed: number;
  size: number;
  at: number;
  start: number;
  lz: boolean;
}

function unpack(bytes: Uint8Array, size: number, flags: number): Uint8Array {
  const kind = flags & 63;
  if (kind === 0) return bytes;
  if (kind === 2 || kind === 3) return lz4(bytes, size);
  throw new Error(`packing ${kind} is not supported`);
}

/** The unpacked contents, one block at a time and only when asked for. */
class Storage {
  private readonly cache = new Map<number, Uint8Array>();
  constructor(
    private readonly file: Uint8Array,
    private readonly blocks: Block[],
  ) {}
  read(start: number, length: number): Uint8Array {
    const out = new Uint8Array(length);
    let done = 0;
    for (const [i, b] of this.blocks.entries()) {
      const from = Math.max(start, b.start);
      const to = Math.min(start + length, b.start + b.size);
      if (from >= to) continue;
      let data = this.cache.get(i);
      if (!data) {
        const packed = this.file.subarray(b.at, b.at + b.packed);
        if (packed.length !== b.packed) throw new Error("bundle is cut off");
        data = b.lz ? lz4(packed, b.size) : packed;
        this.cache.set(i, data);
      }
      out.set(data.subarray(from - b.start, to - b.start), from - start);
      done += to - from;
    }
    if (done !== length) throw new Error("read outside the bundle");
    return out;
  }
}

export function openBundle(buffer: ArrayBuffer): Bundle {
  const file = new Uint8Array(buffer);
  const head = new Reader(file, false);
  if (head.cstr() !== "UnityFS") throw new Error("not a UnityFS bundle");
  const version = head.u32();
  if (version < 6 || version > 7) throw new Error(`bundle version ${version} is not supported`);
  head.cstr();
  head.cstr();
  head.size64();
  const infoPacked = head.u32();
  const infoSize = head.u32();
  const flags = head.u32();
  if (version >= 7) head.align(16);
  if (infoSize > 1 << 24) throw new Error("bundle index out of range");

  let packedInfo: Uint8Array;
  if (flags & 128) packedInfo = file.subarray(file.length - infoPacked);
  else packedInfo = head.take(infoPacked);
  const info = new Reader(unpack(packedInfo, infoSize, flags), false);
  info.take(16);
  let at = head.pos;
  let start = 0;
  const blocks = Array.from({ length: info.count(10) }, (): Block => {
    const size = info.u32();
    const packed = info.u32();
    const kind = info.u16() & 63;
    if (kind === 1 || kind > 3) throw new Error(`packing ${kind} is not supported`);
    const block = { size, packed, at, start, lz: kind !== 0 };
    at += packed;
    start += size;
    return block;
  });
  const storage = new Storage(file, blocks);
  const nodes = new Map<string, { offset: number; size: number }>();
  for (let n = info.count(21); n > 0; n--) {
    const offset = info.size64();
    const size = info.size64();
    info.u32();
    nodes.set(info.cstr(), { offset, size });
  }
  const main = [...nodes].find(([name]) => !name.endsWith(".resS") && !name.endsWith(".resource"));
  if (!main) throw new Error("bundle holds no objects");
  return readObjects(storage, main[1], nodes);
}

function readObjects(storage: Storage, main: { offset: number; size: number }, nodes: Map<string, { offset: number; size: number }>): Bundle {
  const peek = new Reader(storage.read(main.offset, 20), false);
  const metaSize = peek.u32();
  peek.u32();
  const version = peek.u32();
  const dataOffset = peek.u32();
  const little = peek.u8() === 0;
  if (version !== 21) throw new Error(`object file version ${version} is not supported`);

  const r = new Reader(storage.read(main.offset, Math.min(main.size, 20 + metaSize)), little);
  r.pos = 20;
  r.cstr();
  r.i32();
  const typeTree = r.u8() !== 0;
  const classes = Array.from({ length: r.count(23) }, () => {
    const cls = r.i32();
    r.take(3);
    r.take(cls === 114 ? 32 : 16);
    if (typeTree) {
      const count = r.count(32);
      const strings = r.count();
      r.take(count * 32 + strings);
      r.take(r.count(4) * 4);
    }
    return cls;
  });
  const objects = new Map<bigint, { cls: number; start: number; size: number }>();
  for (let n = r.count(20); n > 0; n--) {
    r.align(4);
    const path = r.i64();
    const start = r.u32();
    const size = r.u32();
    objects.set(path, { cls: classes[r.u32()] ?? -1, start, size });
  }
  const body = (o: { start: number; size: number }) => {
    if (o.start + o.size + dataOffset > main.size) throw new Error("object outside its file");
    return new Reader(storage.read(main.offset + dataOffset + o.start, o.size), little);
  };

  const index = [...objects.values()].find((o) => o.cls === CLASS_BUNDLE);
  if (!index) throw new Error("bundle has no index");
  const b = body(index);
  b.str();
  b.take(b.count(12) * 12);
  const named = new Map<string, { cls: number; start: number; size: number }>();
  for (let n = b.count(24); n > 0; n--) {
    const path = b.str();
    b.take(8);
    const file = b.i32();
    const object = objects.get(b.i64());
    // One path can name both a picture and the sprite made from it.
    if (file === 0 && object && (object.cls === CLASS_TEXT || object.cls === CLASS_TEXTURE)) named.set(path, object);
  }
  const find = (path: string, cls: number) => {
    const o = named.get(path);
    if (!o || o.cls !== cls) throw new Error(`not in the bundle: ${path}`);
    return body(o);
  };

  return {
    paths: [...named.keys()],
    text(path) {
      const o = find(path, CLASS_TEXT);
      o.str();
      return o.str().replace(/^\ufeff/, "");
    },
    picture(path) {
      const o = find(path, CLASS_TEXTURE);
      o.str();
      o.take(8); // fallback format, downscale fallback
      const width = o.i32();
      const height = o.i32();
      o.i32(); // complete size
      const format = o.i32();
      o.i32(); // mip levels
      o.take(4); // readable, streaming mips
      o.take(12); // mip priority, image count, dimension
      o.take(24); // filter and wrap settings
      o.take(8); // light map, colour space
      const channels = format === FORMAT_RGBA32 ? 4 : format === FORMAT_RGB24 ? 3 : 0;
      if (!channels) throw new Error(`picture format ${format} is not supported`);
      if (width < 1 || height < 1 || width > 8192 || height > 8192) throw new Error("picture size out of range");
      const need = width * height * channels;
      const inside = o.take(o.count());
      o.align(4);
      let pixels: Uint8Array = inside;
      if (!inside.length) {
        const offset = o.u32();
        const size = o.u32();
        const node = nodes.get(o.str().split("/").pop() ?? "");
        if (!node || offset + size > node.size || size < need) throw new Error("picture data is missing");
        pixels = storage.read(node.offset + offset, need);
      }
      if (pixels.length < need) throw new Error("picture data is too short");
      const rgba = new Uint8ClampedArray(width * height * 4);
      if (channels === 4) rgba.set(pixels.subarray(0, need));
      else
        for (let i = 0, j = 0; i < need; i += 3, j += 4) {
          rgba[j] = pixels[i]!;
          rgba[j + 1] = pixels[i + 1]!;
          rgba[j + 2] = pixels[i + 2]!;
          rgba[j + 3] = 255;
        }
      return { width, height, rgba };
    },
  };
}
