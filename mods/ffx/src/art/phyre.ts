/** Reads the game's texture files (.dds.phyre): find the size in the header; the pixels are the end of the file. */
export interface Pixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

const FORMATS = ["DXT5", "DXT3", "DXT1", "ARGB8", "RGBA8", "L8", "A8"] as const;
type Format = (typeof FORMATS)[number];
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
  if (format[0] !== "D") {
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
  const block = new Uint8Array(64);
  for (let by = 0, at = 0; by < h; by += 4) {
    for (let bx = 0; bx < w; bx += 4, at += step) {
      if (step === 16) unpackAlpha(data, at, format === "DXT5", block);
      unpackColour(data, at + step - 8, step === 8, block);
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

const palette = new Uint8Array(16);
function unpackColour(data: Uint8Array, at: number, oneBitAlpha: boolean, out: Uint8Array) {
  const a = data[at]! | (data[at + 1]! << 8);
  const b = data[at + 2]! | (data[at + 3]! << 8);
  for (const [i, c] of [a, b].entries()) {
    palette[i * 4] = ((c >> 11) * 527 + 23) >> 6;
    palette[i * 4 + 1] = (((c >> 5) & 63) * 259 + 33) >> 6;
    palette[i * 4 + 2] = ((c & 31) * 527 + 23) >> 6;
  }
  const three = oneBitAlpha && a <= b;
  for (let c = 0; c < 3; c++) {
    const [p, q] = [palette[c]!, palette[4 + c]!];
    palette[8 + c] = three ? (p + q) >> 1 : (2 * p + q) / 3;
    palette[12 + c] = three ? 0 : (p + 2 * q) / 3;
  }
  for (let i = 0; i < 16; i++) {
    const n = (data[at + 4 + (i >> 2)]! >> ((i & 3) * 2)) & 3;
    out[i * 4] = palette[n * 4]!;
    out[i * 4 + 1] = palette[n * 4 + 1]!;
    out[i * 4 + 2] = palette[n * 4 + 2]!;
    if (oneBitAlpha) out[i * 4 + 3] = three && n === 3 ? 0 : 255;
  }
}

function unpackAlpha(data: Uint8Array, at: number, smooth: boolean, out: Uint8Array) {
  if (!smooth) {
    for (let i = 0; i < 16; i++) out[i * 4 + 3] = ((data[at + (i >> 1)]! >> ((i & 1) * 4)) & 15) * 17;
    return;
  }
  const a = data[at]!;
  const b = data[at + 1]!;
  for (let i = 0; i < 16; i++) {
    const bit = i * 3;
    const n = ((data[at + 2 + (bit >> 3)]! | ((data[at + 3 + (bit >> 3)] ?? 0) << 8)) >> (bit & 7)) & 7;
    out[i * 4 + 3] = n === 0 ? a : n === 1 ? b : a > b ? ((8 - n) * a + (n - 1) * b) / 7 : n === 6 ? 0 : n === 7 ? 255 : ((6 - n) * a + (n - 1) * b) / 5;
  }
}
