import { bc1, bc2, bc3 } from "@mods/art";

/** Reads the game's texture files (.dds.phyre): find the size in the header; the pixels are the end of the file. */
export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

const FORMATS = ["DXT5", "DXT3", "DXT1", "ARGB8", "RGBA8", "L8", "A8"] as const;
type Format = (typeof FORMATS)[number];
const BLOCK = { DXT1: bc1, DXT3: bc2, DXT5: bc3 };
const BITS: Record<Format, number> = { DXT5: 8, DXT3: 8, DXT1: 4, ARGB8: 32, RGBA8: 32, L8: 8, A8: 8 };

function size(w: number, h: number, format: Format) {
  return format[0] === "D" ? (Math.max(w, 4) * Math.max(h, 4) * BITS[format]) / 8 : (w * h * BITS[format]) / 8;
}

/** half: a quarter of the pixels, for big paintings on a small screen. */
export function readTexture(file: Uint8Array, half = false): Pixels {
  const head = new TextDecoder("latin1").decode(file.subarray(0, 4000));
  const format = FORMATS.find((f) => head.includes(f));
  const name = head.indexOf(".dds");
  if (!format || name < 0) throw new Error("not a texture we know");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  for (let i = name; i < 3400 && i + 8 < file.length; i++) {
    const w = view.getUint32(i, true);
    const h = view.getUint32(i + 4, true);
    if (w < 4 || w > 8192 || h < 4 || h > 8192 || w % 4 || h % 4) continue;
    /* smaller copies of the picture may follow it */
    for (let total = 0, m = 0; m < 13; m++) {
      total += size(Math.max(1, w >> m), Math.max(1, h >> m), format);
      const at = file.length - total;
      if (at > i && at < i + 400) return pixels(file.subarray(at), w, h, format, half);
    }
  }
  throw new Error("the picture's size was not found");
}

function pixels(data: Uint8Array, w: number, h: number, format: Format, half: boolean): Pixels {
  const k = half && format[0] === "D" ? 2 : 1;
  const width = w / k;
  const height = h / k;
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (format !== "DXT1" && format !== "DXT3" && format !== "DXT5") {
    /* rows are stored from the bottom up, here and in the packed ones */
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const from = (y * w + x) * (BITS[format] / 8);
        const to = ((h - 1 - y) * w + x) * 4;
        if (BITS[format] === 8) rgba.set([255, 255, 255, data[from]!], to);
        else rgba.set([data[from + 2]!, data[from + 1]!, data[from]!, data[from + 3]!], to);
      }
    }
    return { width, height, rgba };
  }
  const step = format === "DXT1" ? 8 : 16;
  const unpack = BLOCK[format];
  const block = new Uint8Array(64);
  for (let by = 0, at = 0; by < h; by += 4) {
    for (let bx = 0; bx < w; bx += 4, at += step) {
      unpack(data, at, block, 0, 16);
      for (let y = 0; y < 4; y += k) {
        for (let x = 0; x < 4; x += k) {
          const to = ((height - 1 - (by + y) / k) * width + (bx + x) / k) * 4;
          const p = (y * 4 + x) * 4;
          for (let c = 0; c < 4; c++)
            rgba[to + c] = k === 1 ? block[p + c]! : (block[p + c]! + block[p + 4 + c]! + block[p + 16 + c]! + block[p + 20 + c]!) >> 2;
        }
      }
    }
  }
  return { width, height, rgba };
}
