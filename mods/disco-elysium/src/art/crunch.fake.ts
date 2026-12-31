/** Writes tiny crunched pictures and archives for the tests, so that no picture of the game is needed. */

/** Every symbol of a table takes the same number of bits, so a symbol is its own code. */
const WIDTH = 6;

class Bits {
  private bits: number[] = [];
  put(value: number, count: number) {
    for (let i = count - 1; i >= 0; i--) this.bits.push((value >> i) & 1);
    return this;
  }
  /** A table with the 64 symbols 0 to 63, 6 bits each: the length 6 once, then "the same again". */
  table() {
    this.put(64, 14).put(20, 5);
    // How long the code of each code length is, in the order the format wants them: 20 ("7 to 70 more") and 6 get one bit.
    for (const length of [17, 18, 19, 20, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]) this.put(length === 20 || length === 6 ? 1 : 0, 3);
    return this.put(0, 1)
      .put(1, 1)
      .put(63 - 7, 6);
  }
  symbols(...all: number[]) {
    for (const s of all) this.put(s, WIDTH);
    return this;
  }
  done() {
    const out: number[] = [];
    for (let i = 0; i < this.bits.length; i += 8)
      out.push(
        parseInt(
          this.bits
            .slice(i, i + 8)
            .join("")
            .padEnd(8, "0"),
          2,
        ),
      );
    return out;
  }
}

export interface Fake {
  width: number;
  height: number;
  /** Steps from one colour pair to the next: red, green, blue, red, green, blue. */
  ends: number[][];
  /** Steps from one pattern to the next: eight times four bits. */
  picks: number[][];
  alphaEnds?: number[][];
  alphaPicks?: number[][];
  /** The symbols of the blocks as they are stored. */
  blocks: number[];
}
export function crunched({ width, height, ends, picks, alphaEnds, alphaPicks, blocks }: Fake): Uint8Array {
  const alpha = !!alphaEnds && !!alphaPicks;
  const parts = [
    {
      bytes: new Bits()
        .table()
        .table()
        .symbols(...ends.flat())
        .done(),
      count: ends.length,
    },
    {
      bytes: new Bits()
        .table()
        .symbols(...picks.flat())
        .done(),
      count: picks.length,
    },
    {
      bytes: alpha
        ? new Bits()
            .table()
            .symbols(...alphaEnds.flat())
            .done()
        : [],
      count: alphaEnds?.length ?? 0,
    },
    {
      bytes: alpha
        ? new Bits()
            .table()
            .symbols(...alphaPicks.flat())
            .done()
        : [],
      count: alphaPicks?.length ?? 0,
    },
  ];
  const tables = new Bits().table().table().table();
  if (alpha) tables.table().table();
  const last = tables.done();
  const big = (value: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (value / 256 ** (bytes - 1 - i)) & 255);
  let at = 74;
  const body: number[] = [];
  const add = (bytes: number[]) => {
    body.push(...bytes);
    at += bytes.length;
    return at - bytes.length;
  };
  const palettes = parts.flatMap(({ bytes, count }) => [...big(add(bytes), 3), ...big(bytes.length, 3), ...big(count, 2)]);
  const place = add(last);
  const level = add(new Bits().symbols(...blocks).done());
  const head = [0x48, 0x78, ...big(74, 2), 0, 0, ...big(at, 4), 0, 0, ...big(width, 2), ...big(height, 2), 1, 1, alpha ? 2 : 0, 0, 0];
  return Uint8Array.from([...head, ...Array(12).fill(0), ...palettes, ...big(last.length, 2), ...big(place, 3), ...big(level, 4), ...body]);
}

const little = (value: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(value / 256 ** i) & 255);
const pad = (bytes: number[], to = 4) => [...bytes, ...Array((to - (bytes.length % to)) % to).fill(0)];
const text = (s: string) => pad([...little(s.length, 4), ...new TextEncoder().encode(s)]);

export interface FakeTexture {
  name: string;
  width: number;
  height: number;
  format: number;
  file: string;
  at: number;
  length: number;
  /** Its points are in the archive itself. */
  inside?: boolean;
}
export function archive(textures: FakeTexture[], version = 22): Uint8Array {
  const objects = textures.map((t) => {
    const fields = [0, 0, t.width, t.height, t.length, 0, t.format, 1, 0, 0, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, t.inside ? 4 : 0];
    return [...text(t.name), ...fields.flatMap((f) => little(f, 4)), ...little(t.at, 8), ...little(t.length, 4), ...text(t.file)];
  });
  const other = [1, 2, 3, 4, 5, 6, 7, 8];
  const data: number[] = [...other];
  const entries = [[...little(1, 8), ...little(0, 8), ...little(other.length, 4), ...little(0, 4)]];
  objects.forEach((o, i) => {
    entries.push([...little(i + 2, 8), ...little(data.length, 8), ...little(o.length, 4), ...little(1, 4)]);
    data.push(...o);
  });
  const type = (id: number) => [...little(id, 4), 0, 0, 0, ...Array(id === 114 ? 32 : 16).fill(9)];
  const start = [...new TextEncoder().encode("2020.3.12f1"), 0, ...little(19, 4), 0, ...little(2, 4), ...type(114), ...type(28), ...little(entries.length, 4)];
  const tables = [...pad(start), ...entries.flat()];
  const big = (value: number, bytes: number) => little(value, bytes).reverse();
  const from = 48 + tables.length;
  const head = [
    ...Array(8).fill(0),
    ...big(version, 4),
    ...Array(4).fill(0),
    0,
    0,
    0,
    0,
    ...big(tables.length, 4),
    ...big(from + data.length, 8),
    ...big(from, 8),
    ...Array(8).fill(0),
  ];
  return Uint8Array.from([...head, ...tables, ...data]);
}
