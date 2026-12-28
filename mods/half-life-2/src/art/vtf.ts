import { unpack } from "@mods/art";

/** Decodes the largest picture of a Valve texture. Only the two formats our pictures use: DXT1 and DXT5. Written from the format description. */
export interface Picture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray<ArrayBuffer>;
}

const DXT1 = 13;
const DXT5 = 15;

export function decodeVtf(buffer: ArrayBuffer): Picture {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x00465456) throw new Error("not a VTF picture");
  const width = view.getUint16(16, true);
  const height = view.getUint16(18, true);
  const format = view.getInt32(52, true);
  if (format !== DXT1 && format !== DXT5) throw new Error(`VTF format ${format}`);
  if (!width || !height || width > 2048 || height > 2048) throw new Error(`VTF size ${width}x${height}`);
  const step = format === DXT1 ? 8 : 16;
  const across = Math.ceil(width / 4);
  const down = Math.ceil(height / 4);
  // Smaller copies come first, so the largest is the end of the file.
  const start = buffer.byteLength - across * down * step;
  if (start < 64) throw new Error("VTF picture is cut off");
  const blocks = new Uint8Array(buffer, start);
  return { width, height, rgba: unpack({ format: format === DXT1 ? "bc1" : "bc3", data: blocks, width, height }) };
}
