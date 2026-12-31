import { unpack, type Format } from "@mods/art";

export interface Picture {
  width: number;
  height: number;
  /** Red, green, blue, alpha. */
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

const BLOCKS: Record<number, Format> = { 13: "bc1", 14: "bc2", 15: "bc3" };
/** Plain formats: where red, green, blue and alpha stand in one point, and how long it is. */
const PLAIN: Record<number, { at: [number, number, number, number?]; size: number }> = {
  0: { at: [0, 1, 2, 3], size: 4 }, // RGBA8888
  2: { at: [0, 1, 2], size: 3 }, // RGB888
  3: { at: [2, 1, 0], size: 3 }, // BGR888
  12: { at: [2, 1, 0, 3], size: 4 }, // BGRA8888
  16: { at: [2, 1, 0], size: 4 }, // BGRX8888
};

/**
 * Decodes the largest picture of a Valve texture (VTF): DXT1, DXT3, DXT5 and the plain 8 bit formats.
 * Only for textures with one frame and one face. Written from the format description.
 */
export function decodeVtf(buffer: ArrayBuffer, largest = 2048): Picture {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x00465456) throw new Error("not a VTF picture");
  const width = view.getUint16(16, true);
  const height = view.getUint16(18, true);
  const code = view.getInt32(52, true);
  if (!width || !height || width > largest || height > largest) throw new Error(`VTF size ${width}x${height}`);
  const [format, plain] = [BLOCKS[code], PLAIN[code]];
  if (!format && !plain) throw new Error(`VTF format ${code}`);
  const size = format ? Math.ceil(width / 4) * Math.ceil(height / 4) * (format === "bc1" ? 8 : 16) : width * height * plain!.size;
  // Smaller copies come first, so the largest is the end of the file.
  const start = buffer.byteLength - size;
  if (start < 64) throw new Error("VTF picture is cut off");
  const data = new Uint8Array(buffer, start);
  if (format) return { width, height, rgba: unpack({ format, data, width, height }) };
  const rgba = new Uint8ClampedArray(width * height * 4);
  const [r, g, b, a] = plain!.at;
  for (let from = 0, to = 0; to < rgba.length; from += plain!.size, to += 4) {
    rgba[to] = data[from + r]!;
    rgba[to + 1] = data[from + g]!;
    rgba[to + 2] = data[from + b]!;
    rgba[to + 3] = a === undefined ? 255 : data[from + a]!;
  }
  return { width, height, rgba };
}
