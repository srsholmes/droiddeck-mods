import { unpackLzx } from "./lzx.ts";

/** A picture as the browser wants it: four bytes per pixel, not multiplied by alpha. */
export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

/** Walks through the unpacked content of an .xnb file. */
export class Reader {
  at = 0;
  readonly view: DataView;
  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  byte(): number {
    return this.view.getUint8(this.at++);
  }
  int(): number {
    this.at += 4;
    return this.view.getInt32(this.at - 4, true);
  }
  /** Seven bits per byte, lowest first. */
  packedInt(): number {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = this.byte();
      value |= (b & 127) << shift;
      if (b < 128) return value;
    }
    throw new Error("XNB: bad number");
  }
  text(): string {
    const length = this.packedInt();
    this.at += length;
    return new TextDecoder().decode(this.bytes.subarray(this.at - length, this.at));
  }
}

/** Opens the container: checks the header, unpacks, and stops at the first object. Returns the names of its readers. */
export function openXnb(file: ArrayBuffer): { reader: Reader; types: string[] } {
  const raw = new Uint8Array(file);
  const head = new Reader(raw);
  if (raw.length < 14 || raw[0] !== 0x58 || raw[1] !== 0x4e || raw[2] !== 0x42) throw new Error("not an XNB file");
  const flags = raw[5]!;
  if (flags & 0x40) throw new Error("XNB: packed in a way the PC game does not use");
  head.at = 10;
  const body = flags & 0x80 ? unpackLzx(raw, 14, head.int()) : raw.subarray(10);
  const reader = new Reader(body);
  const types: string[] = [];
  for (let n = reader.packedInt(); n > 0; n--) {
    types.push(reader.text());
    reader.int(); // reader version
  }
  reader.packedInt(); // shared resources
  return { reader, types };
}

/** Reads one Texture2D at the reader's place. Only plain colour, which is what the game ships. */
export function readTexture(r: Reader): Pixels {
  const format = r.int();
  const width = r.int();
  const height = r.int();
  const levels = r.int();
  if (format !== 0) throw new Error(`picture format ${format} is not supported`);
  if (width < 1 || height < 1 || width > 8192 || height > 8192) throw new Error("impossible picture size");
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let level = 0; level < levels; level++) {
    const size = r.int();
    if (level === 0) rgba.set(r.bytes.subarray(r.at, r.at + rgba.length));
    r.at += size;
  }
  // The game stores colour multiplied by alpha; the browser wants it plain.
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3]!;
    if (a === 0 || a === 255) continue;
    for (let c = 0; c < 3; c++) rgba[i + c] = (rgba[i + c]! * 255) / a;
  }
  return { width, height, rgba };
}

export function readPicture(file: ArrayBuffer): Pixels {
  const { reader } = openXnb(file);
  reader.packedInt(); // which reader: there is only one
  return readTexture(reader);
}
