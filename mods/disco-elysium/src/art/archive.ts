/** Finds the pictures in one of Unity's .assets files. The files of Unity 2020 are read (serialized file version 22). */

/** One picture: what it is and where its points are. */
export interface Texture {
  name: string;
  width: number;
  height: number;
  /** Unity's number for how the points are packed. */
  format: number;
  /** The file that has the points, next to the .assets file. */
  file: string;
  at: number;
  length: number;
}

/** Part of a file: `length` bytes from `at` on. */
export type Read = (at: number, length: number) => Promise<Uint8Array>;

const TEXTURE = 28;
const SCRIPT = 114;
const HEADER = 48;

/** By name. The first of several with one name wins. */
export async function readTextures(read: Read): Promise<Map<string, Texture>> {
  const head = view(await read(0, HEADER));
  const [version, tables, data] = [head.getUint32(8), head.getUint32(20), Number(head.getBigUint64(32))];
  if (version !== 22 || head.getUint8(16) !== 0) throw new Error(`the archive has version ${version}, which this cannot read`);
  if (tables > 4_000_000) throw new Error("the archive's list is too long");
  const places = texturePlaces(await read(HEADER, tables));
  if (!places.length) return new Map();
  // They lie next to each other, so one piece of the file has all of them.
  const from = places.reduce((least, p) => Math.min(least, p.at), Infinity);
  const to = places.reduce((most, p) => Math.max(most, p.at + p.length), 0);
  if (to - from > 8_000_000) throw new Error("the archive's pictures are too far apart");
  const all = await read(data + from, to - from);
  const found = new Map<string, Texture>();
  for (const p of places) {
    const texture = readTexture(all.subarray(p.at - from, p.at - from + p.length));
    if (texture && !found.has(texture.name)) found.set(texture.name, texture);
  }
  return found;
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Where the pictures' descriptions are, counted from the start of the archive's data. */
function texturePlaces(bytes: Uint8Array) {
  const v = view(bytes);
  let at = bytes.indexOf(0) + 1 + 4; // the engine's version as text, then the platform
  if (v.getUint8(at++)) throw new Error("the archive describes its types, which this cannot read");
  const types: number[] = [];
  const typeCount = v.getInt32(at, true);
  at += 4;
  for (let i = 0; i < typeCount; i++) {
    const type = v.getInt32(at, true);
    types.push(type);
    at += 4 + 1 + 2 + (type === SCRIPT ? 16 : 0) + 16;
  }
  const count = v.getInt32(at, true);
  at += 4;
  const places: { at: number; length: number }[] = [];
  // Entries start at a multiple of 4 in the file; the header's 48 bytes do not change that.
  for (at = (at + 3) & ~3; places.length < count && at + 24 <= bytes.length; at += 24)
    if (types[v.getInt32(at + 20, true)] === TEXTURE) places.push({ at: Number(v.getBigInt64(at + 8, true)), length: v.getUint32(at + 16, true) });
  return places;
}

function readTexture(bytes: Uint8Array): Texture | undefined {
  const v = view(bytes);
  const text = (at: number) => {
    const length = v.getUint32(at, true);
    return { text: new TextDecoder().decode(bytes.subarray(at + 4, at + 4 + length)), end: (at + 4 + length + 3) & ~3 };
  };
  try {
    const { text: name, end } = text(0);
    const extra = v.getUint32(end + 80, true);
    let at = end + 84 + ((extra + 3) & ~3);
    if (v.getUint32(at, true)) return undefined; // its points are right here: small icons, none that are used
    at += 4;
    return {
      name,
      width: v.getInt32(end + 8, true),
      height: v.getInt32(end + 12, true),
      format: v.getInt32(end + 24, true),
      at: Number(v.getBigUint64(at, true)),
      length: v.getUint32(at + 8, true),
      file: text(at + 12).text,
    };
  } catch {
    return undefined; // laid out differently: this one is not there, the others may be
  }
}
