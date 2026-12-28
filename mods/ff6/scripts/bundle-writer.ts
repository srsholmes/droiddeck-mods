/** Writes the smallest Unity bundle src/unity/bundle.ts can read: texts and pictures, nothing packed. For made-up files only. */

export interface Drawing {
  width: number;
  height: number;
  /** Width x height x 4, top row first. */
  rgba: Uint8Array;
}
export type Content = Record<string, string | Drawing>;

const be32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const be64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64BE(BigInt(n));
  return b;
};
const le32 = (...all: number[]) => {
  const b = Buffer.alloc(4 * all.length);
  all.forEach((n, i) => b.writeInt32LE(n, 4 * i));
  return b;
};
const le64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return b;
};
const cstr = (s: string) => Buffer.from(`${s}\0`);
const pad = (b: Buffer, n: number) => Buffer.concat([b, Buffer.alloc((n - (b.length % n)) % n)]);
/** Unity's own strings: length, bytes, padding to 4. */
const str = (s: string) => pad(Buffer.concat([le32(Buffer.byteLength(s)), Buffer.from(s)]), 4);

const TEXTURE = 28;
const TEXT = 49;
const INDEX = 142;
const CLASSES = [TEXTURE, TEXT, INDEX];
const RGBA32 = 4;

function texture(name: string, d: Drawing): Buffer {
  const size = d.rgba.length;
  return Buffer.concat([str(name), Buffer.alloc(8), le32(d.width, d.height, size, RGBA32, 1), Buffer.alloc(4 + 12 + 24 + 8), le32(size), d.rgba]);
}

/** `files` by their path in the bundle. Pictures are stored bottom row first, as Unity does, except those whose path `upright` accepts. */
export function writeBundle(files: Content, upright: (path: string) => boolean = () => false): Uint8Array {
  const objects = Object.entries(files).map(([path, content], i) => {
    const name = path
      .split("/")
      .pop()!
      .replace(/\.\w+$/, "");
    if (typeof content === "string") return { path, id: i + 2, cls: TEXT, body: Buffer.concat([str(name), str(content)]) };
    const row = content.width * 4;
    const rows = Array.from({ length: content.height }, (_, y) => content.rgba.subarray(y * row, (y + 1) * row));
    return { path, id: i + 2, cls: TEXTURE, body: texture(name, { ...content, rgba: Buffer.concat(upright(path) ? rows : rows.reverse()) }) };
  });
  const index = Buffer.concat([
    str("stand-in"),
    le32(0, objects.length),
    ...objects.map((o) => Buffer.concat([str(o.path), Buffer.alloc(8), le32(0), le64(o.id)])),
  ]);
  const all = [{ id: 1, cls: INDEX, body: index }, ...objects];

  let start = 0;
  const table = all.map((o) => {
    const row = Buffer.concat([le64(o.id), le32(start, o.body.length, CLASSES.indexOf(o.cls))]);
    start += pad(o.body, 8).length;
    return row;
  });
  const types = Buffer.concat([
    cstr("2019.4.0f1"),
    le32(19),
    Buffer.from([0]),
    le32(CLASSES.length),
    ...CLASSES.map((c) => Buffer.concat([le32(c), Buffer.alloc(19)])),
  ]);
  // The list of objects starts at a multiple of 4, counted from the start of the file (20 bytes before `types`).
  const meta = Buffer.concat([pad(Buffer.concat([types, le32(all.length)]), 4), ...table]);
  const data = pad(Buffer.concat([Buffer.alloc(20), meta]), 16).length;
  const size = data + start;
  const head = Buffer.concat([be32(meta.length), be32(size), be32(21), be32(data), Buffer.alloc(4)]);
  const file = Buffer.concat([pad(Buffer.concat([head, meta]), 16), ...all.map((o) => pad(o.body, 8))]);

  const info = Buffer.concat([
    Buffer.alloc(16),
    be32(1), // one block
    be32(size),
    be32(size),
    Buffer.alloc(2),
    be32(1), // one file in it
    be64(0),
    be64(size),
    be32(4),
    cstr("CAB-stand-in"),
  ]);
  const front = Buffer.concat([cstr("UnityFS"), be32(6), cstr("5.x.x"), cstr("2019.4.0f1")]);
  return new Uint8Array(Buffer.concat([front, be64(front.length + 20 + info.length + size), be32(info.length), be32(info.length), be32(0), info, file]));
}
