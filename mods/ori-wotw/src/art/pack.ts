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

/** Decodes `rows` pixel rows from the top one `y`, both multiples of 4, to RGBA. */
export function decodeRows(p: Picture, y: number, rows: number): Uint8ClampedArray<ArrayBuffer> {
  const { width, height, data } = p;
  const out = new Uint8ClampedArray(width * rows * 4);
  const block = p.format === 10 ? 8 : 16;
  const across = Math.ceil(width / 4);
  const alpha = new Uint8Array(8).fill(255);
  const colour = new Uint8Array(16);
  for (let row = 0; row < rows; row += 4) {
    const line = (height - y - row - 4) / 4; // the file starts at the bottom
    for (let column = 0; column < across; column++) {
      let at = (line * across + column) * block;
      let low = 0;
      let high = 0;
      if (block === 16) {
        const a = data[at]!;
        const b = data[at + 1]!;
        alpha[0] = a;
        alpha[1] = b;
        for (let i = 2; i < 8; i++) alpha[i] = a > b ? ((8 - i) * a + (i - 1) * b) / 7 : i < 6 ? ((6 - i) * a + (i - 1) * b) / 5 : i === 6 ? 0 : 255;
        low = data[at + 2]! | (data[at + 3]! << 8) | (data[at + 4]! << 16);
        high = data[at + 5]! | (data[at + 6]! << 8) | (data[at + 7]! << 16);
        at += 8;
      }
      const c0 = data[at]! | (data[at + 1]! << 8);
      const c1 = data[at + 2]! | (data[at + 3]! << 8);
      const four = block === 16 || c0 > c1;
      for (let i = 0; i < 2; i++) {
        const c = i ? c1 : c0;
        colour[i * 4] = ((c >> 11) * 255 + 15) / 31;
        colour[i * 4 + 1] = (((c >> 5) & 63) * 255 + 31) / 63;
        colour[i * 4 + 2] = ((c & 31) * 255 + 15) / 31;
        colour[i * 4 + 3] = 255;
      }
      for (let i = 0; i < 4; i++) {
        const a = colour[i]!;
        const b = colour[i + 4]!;
        colour[8 + i] = four ? (2 * a + b) / 3 : (a + b) / 2;
        colour[12 + i] = four ? (a + 2 * b) / 3 : 0;
      }
      if (four) colour[11] = colour[15] = 255;
      const picks = data[at + 4]! | (data[at + 5]! << 8) | (data[at + 6]! << 16) | (data[at + 7]! << 24);
      for (let i = 0; i < 16; i++) {
        const x = column * 4 + (i & 3);
        const to = ((row + 3 - (i >> 2)) * width + x) * 4;
        const c = ((picks >>> (i * 2)) & 3) * 4;
        out[to] = colour[c]!;
        out[to + 1] = colour[c + 1]!;
        out[to + 2] = colour[c + 2]!;
        out[to + 3] = block === 16 ? alpha[((i < 8 ? low : high) >> ((i & 7) * 3)) & 7]! : colour[c + 3]!;
      }
    }
  }
  return out;
}
