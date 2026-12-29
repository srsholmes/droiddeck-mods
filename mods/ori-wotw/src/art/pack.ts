import { unpack } from "@mods/art";

/** Reads the picture files the game part makes. Their layout: game-src/pictures.h. */
export interface Picture {
  name: string;
  width: number;
  height: number;
  /** 10: DXT1, 12: DXT5, in 4x4 blocks, lowest row first. */
  format: number;
  data: Uint8Array;
}

const HEAD = 24;
const ENTRY = 64;

export function readPack(file: ArrayBuffer): Map<string, Picture> {
  const view = new DataView(file);
  const text = (at: number, length: number) => new TextDecoder().decode(new Uint8Array(file, at, length)).replace(/\0.*$/s, "");
  if (file.byteLength < HEAD || text(0, 8) !== "ORIPICT1" || view.getUint32(16, true) !== file.byteLength) throw new Error("not a finished picture file");
  const pictures = new Map<string, Picture>();
  for (let i = 0; i < view.getUint32(12, true); i++) {
    const at = HEAD + i * ENTRY;
    const [width, height, format] = [view.getUint16(at + 40, true), view.getUint16(at + 42, true), view.getUint32(at + 44, true)];
    const [from, size] = [view.getUint32(at + 48, true), view.getUint32(at + 52, true)];
    if ((format !== 10 && format !== 12) || size !== Math.ceil(width / 4) * Math.ceil(height / 4) * (format === 10 ? 8 : 16) || from + size > file.byteLength)
      throw new Error("a picture does not fit its file");
    const name = text(at, 40);
    pictures.set(name, { name, width, height, format, data: new Uint8Array(file, from, size) });
  }
  return pictures;
}

/** RGBA of `rows` pixel rows from the top one `y`, both multiples of 4. The file has the lowest row first. */
export function decodeRows({ width, height, format, data }: Picture, y: number, rows: number): Uint8ClampedArray<ArrayBuffer> {
  const stored = unpack({ format: format === 10 ? "bc1" : "bc3", data, width, height }, { x: 0, y: height - y - rows, width, height: rows });
  const out = new Uint8ClampedArray(stored.length);
  for (let row = 0; row < rows; row++) out.set(stored.subarray(row * width * 4, (row + 1) * width * 4), (rows - 1 - row) * width * 4);
  return out;
}
