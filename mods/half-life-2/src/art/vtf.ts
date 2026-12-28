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
  const rgba = new Uint8ClampedArray(width * height * 4);
  const palette = new Uint8Array(16);
  const alphas = new Uint8Array(8);
  for (let by = 0; by < down; by++)
    for (let bx = 0; bx < across; bx++) {
      let at = start + (by * across + bx) * step;
      let alphaBits = 0n;
      if (format === DXT5) {
        fillAlphas(alphas, view.getUint8(at), view.getUint8(at + 1));
        alphaBits = view.getBigUint64(at, true) >> 16n;
        at += 8;
      }
      fillPalette(palette, view.getUint16(at, true), view.getUint16(at + 2, true), format === DXT5);
      const bits = view.getUint32(at + 4, true);
      for (let i = 0; i < 16; i++) {
        const x = bx * 4 + (i & 3);
        const y = by * 4 + (i >> 2);
        if (x >= width || y >= height) continue;
        const c = ((bits >>> (i * 2)) & 3) * 4;
        const to = (y * width + x) * 4;
        rgba[to] = palette[c]!;
        rgba[to + 1] = palette[c + 1]!;
        rgba[to + 2] = palette[c + 2]!;
        rgba[to + 3] = format === DXT5 ? alphas[Number((alphaBits >> BigInt(i * 3)) & 7n)]! : palette[c + 3]!;
      }
    }
  return { width, height, rgba };
}

function fillPalette(p: Uint8Array, a: number, b: number, fourColours: boolean) {
  const put = (i: number, c: number) => p.set([((c >> 11) * 255) / 31, (((c >> 5) & 63) * 255) / 63, ((c & 31) * 255) / 31, 255], i);
  put(0, a);
  put(4, b);
  for (let k = 0; k < 3; k++) {
    const x = p[k]!;
    const y = p[k + 4]!;
    p[k + 8] = fourColours || a > b ? (2 * x + y) / 3 : (x + y) / 2;
    p[k + 12] = fourColours || a > b ? (x + 2 * y) / 3 : 0;
  }
  p[11] = 255;
  p[15] = fourColours || a > b ? 255 : 0;
}

function fillAlphas(t: Uint8Array, a: number, b: number) {
  t[0] = a;
  t[1] = b;
  for (let i = 2; i < 8; i++) t[i] = a > b ? ((8 - i) * a + (i - 1) * b) / 7 : i < 6 ? ((6 - i) * a + (i - 1) * b) / 5 : i === 6 ? 0 : 255;
}
