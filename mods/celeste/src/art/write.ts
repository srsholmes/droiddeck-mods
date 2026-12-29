/** For the tests: writes small files in the game's formats, so that none of the game's own are needed. */
export class Writer {
  private readonly out: number[] = [];
  u8 = (...n: number[]) => (this.out.push(...n.map((v) => v & 255)), this);
  i16 = (n: number) => this.u8(n, n >> 8);
  i32 = (n: number) => this.u8(n, n >> 8, n >> 16, n >> 24);
  f32 = (n: number) => this.u8(...new Uint8Array(new Float32Array([n]).buffer));
  text(t: string) {
    const bytes = new TextEncoder().encode(t);
    let n = bytes.length;
    while (n > 127) {
      this.u8((n & 127) | 128);
      n >>= 7;
    }
    return this.u8(n, ...bytes);
  }
  file = () => new Uint8Array(this.out).buffer;
}

export interface Made {
  name: string;
  has?: Record<string, boolean | number | string>;
  in?: Made[];
}

/** A map file. Whole numbers are written small, others as fractions, texts with line breaks in the packed form. */
export function writeMap(root: Made): ArrayBuffer {
  const names: string[] = [];
  const word = (t: string) => (names.includes(t) ? names.indexOf(t) : names.push(t) - 1);
  const body = new Writer();
  const node = (n: Made) => {
    const has = Object.entries(n.has ?? {});
    body.i16(word(n.name)).u8(has.length);
    for (const [key, v] of has) {
      body.i16(word(key));
      if (typeof v === "boolean") body.u8(0, v ? 1 : 0);
      else if (typeof v === "string" && v.includes("\n")) {
        body.u8(7).i16(v.length * 2);
        for (const c of v) body.u8(1, c.charCodeAt(0));
      } else if (typeof v === "string") body.u8(5).i16(word(v));
      else if (!Number.isInteger(v)) body.u8(4).f32(v);
      else if (v >= 0 && v < 256) body.u8(1, v);
      else if (Math.abs(v) < 32768) body.u8(2).i16(v);
      else body.u8(3).i32(v);
    }
    body.i16(n.in?.length ?? 0);
    n.in?.forEach(node);
  };
  node(root);
  const head = new Writer().text("CELESTE MAP").text("made-up").i16(names.length);
  for (const n of names) head.text(n);
  return new Uint8Array([...new Uint8Array(head.file()), ...new Uint8Array(body.file())]).buffer;
}
