import { unpack } from "@mods/art";
import { Bytes, need } from "./bytes.ts";
import { gunpack } from "./gdeflate.ts";

export interface Picture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}
/** Every portrait sheet is alike: the painted portrait is this part of it, the rest are its small versions. */
const SHEET = { width: 520, height: 388 };
const FACE = { x: 391, y: 1, width: 128, height: 192 };

/** The painted portrait of a wldface texture. Only the tiles and blocks it lies in are unpacked. */
export function readFace(file: Uint8Array): Picture {
  const b = new Bytes(file);
  need(b.u16(0x32) === SHEET.width && b.u16(0x34) === SHEET.height, "it is not a portrait");
  const [at, size] = [b.u32(0x48), b.u32(0x50)];
  /* rows of blocks begin at multiples of 256 bytes; the last one is not filled up */
  const pitch = Math.ceil(((SHEET.width / 4) * 16) / 256) * 256;
  const rows = Math.ceil((FACE.y + FACE.height) / 4) * pitch;
  const raw = gunpack(b.slice(at, b.size - at), size, rows);
  need(raw.length >= rows, "the portrait is cut off");
  const rgba = unpack({ format: "bc7", data: raw, ...SHEET, pitch }, FACE);
  return { width: FACE.width, height: FACE.height, rgba };
}
