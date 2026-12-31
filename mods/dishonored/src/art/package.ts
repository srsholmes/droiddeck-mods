/**
 * Reads pictures out of the game's Unreal packages (UI_Powers_Large.upk and its sisters). Only what those need: packages
 * that are not compressed as a whole, and pictures whose points are inside the package. My own reading of the format.
 */
export interface Picture {
  format: "bc1" | "bc3";
  width: number;
  height: number;
  data: Uint8Array;
}

const TAG = 0x9e2a83c1;
const FORMATS: Record<string, Picture["format"]> = { PF_DXT1: "bc1", PF_DXT5: "bc3" };
/** The points are in another file, or not there at all. */
const ELSEWHERE = 0x1 | 0x20;
/** They are packed once more. */
const PACKED = 0x2 | 0x10 | 0x80;

class Reader {
  readonly view: DataView;
  constructor(
    readonly bytes: Uint8Array,
    public at = 0,
  ) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  /** A method, since "r.at += r.i32()" would forget that reading moves on too. */
  skip(n: number) {
    if (n < 0 || this.at + n > this.bytes.length) throw new Error("the package is damaged"); // never backwards: that could go on forever
    this.at += n;
  }
  i32() {
    const n = this.view.getInt32(this.at, true); // throws at the end of the file
    this.at += 4;
    return n;
  }
  text() {
    const n = this.i32();
    const size = n < 0 ? -2 * n : n;
    if (size > 4096 || this.at + size > this.bytes.length) throw new Error("not a text");
    const raw = this.bytes.subarray(this.at, this.at + size);
    this.at += size;
    return new TextDecoder(n < 0 ? "utf-16le" : "latin1").decode(raw).replace(/\0$/, "");
  }
}

/** The pictures in a package, by name in small letters. Each is found at once and unpacked by the caller when it is shown. */
export function pictures(file: ArrayBuffer): Map<string, () => Picture> {
  const r = new Reader(new Uint8Array(file));
  if (r.i32() >>> 0 !== TAG) throw new Error("not an Unreal package");
  r.at = 12;
  r.text(); // its folder
  r.skip(4); // flags
  const [nameCount, nameAt, exportCount, exportAt, importCount, importAt] = [r.i32(), r.i32(), r.i32(), r.i32(), r.i32(), r.i32()];
  r.skip(5 * 4 + 16); // where other tables are, and its number
  r.skip(r.i32() * 12 + 4); // older generations, engine
  r.skip(4); // cooker
  if (r.i32() !== 0) throw new Error("the package is compressed");

  r.at = nameAt!;
  const names: string[] = [];
  for (let i = 0; i < nameCount!; i++) {
    names.push(r.text());
    r.skip(8);
  }
  const name = () => {
    const [i, n] = [r.i32(), r.i32()];
    const s = names[i];
    if (s === undefined) throw new Error("a name that is not there");
    return n ? `${s}_${n - 1}` : s;
  };
  // a class is an import: count backwards from -1
  const isPicture = new Set<number>();
  for (let i = 0; i < importCount!; i++) {
    r.at = importAt! + 28 * i + 20;
    if (name() === "Texture2D") isPicture.add(-i - 1);
  }
  const found = new Map<string, () => Picture>();
  r.at = exportAt!;
  for (let i = 0; i < exportCount!; i++) {
    const cls = r.i32();
    r.skip(8);
    const title = name();
    r.skip(4 + 8); // archetype, flags
    const size = r.i32();
    const at = r.i32();
    r.skip(4);
    r.skip(r.i32() * 4 + 16 + 4);
    if (isPicture.has(cls)) found.set(title.toLowerCase(), () => picture(r.bytes, names, at, at + size));
  }
  return found;
}

function picture(bytes: Uint8Array, names: string[], from: number, end: number): Picture {
  const r = new Reader(bytes, from + 4);
  let format: string | undefined;
  for (;;) {
    if (r.at >= end) throw new Error("the picture's fields never end");
    const key = names[r.i32()];
    r.skip(4);
    if (key === "None") break;
    const type = names[r.i32()];
    r.skip(4);
    const size = r.i32();
    r.skip(4);
    if (type === "StructProperty" || type === "ByteProperty") r.skip(8);
    else if (type === "BoolProperty") r.skip(1);
    if (key === "Format") format = names[new Reader(bytes, r.at).i32()];
    r.skip(size);
  }
  const points = () => {
    const flags = r.i32();
    r.skip(4);
    const size = r.i32();
    r.skip(4);
    if (flags & ELSEWHERE) return undefined;
    const data = bytes.subarray(r.at, r.at + size);
    r.skip(size);
    return flags & PACKED ? undefined : data;
  };
  points(); // the artist's original, never shipped
  for (let left = r.i32(); left > 0 && r.at < end; left--) {
    const data = points();
    const [width, height] = [r.i32(), r.i32()];
    const known = FORMATS[format ?? ""];
    if (data?.length && known) return { format: known, width, height, data };
  }
  throw new Error(`no points of a kind this page knows (${format})`);
}
