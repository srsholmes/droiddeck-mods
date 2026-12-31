/** Fields the made-up program knows, and where they are: in the map or the things (stored at an address) or in the game object. */
const MAP = { worldmap: 8004, finalmode: 8504, finalstretch: 8505, showtargets: 8585, showtrinkets: 8586 };
const OBJ = { flags: 36, collect: 136 };
const GAME = { deathcounts: 228, seconds: 244, hours: 252, totalflips: 1052, hardestroomdeaths: 1084, disabletemporaryaudiopause: 2746 };
export type Name = keyof typeof MAP | keyof typeof OBJ | keyof typeof GAME;

export const BASE = 0x400000;
const DATA = 0x3000;
const DATA_N = 0x20000;
/** From the start of the program. */
export const AT = { game: DATA + 0x100, map: DATA + 0x100 + 2784, obj: DATA + 0x18000, elsewhere: DATA + 0x15004 };

interface Options {
  /** 0x14c is 32-bit Intel. */
  machine?: number;
  /** Fields moved by so many bytes, as another version would. */
  moved?: Partial<Record<Name, number>>;
  /** Fields the program does not name. */
  without?: Name[];
  version?: string;
}

/** A made-up VVVVVV.exe: a program header, instructions that fill the fields right after their names are used, and the names. */
export function program({ machine = 0x14c, moved = {}, without = [], version = "v2.4.4" }: Options = {}): Buffer {
  const texts = Buffer.alloc(0x800);
  const code = Buffer.alloc(0x1000, 0x90);
  let [t, c] = [1, 0];
  const text = (s: string) => {
    texts.write(s, t, "latin1");
    const va = BASE + 0x2000 + t;
    t += s.length + 1;
    return va;
  };
  const imm = (bytes: number[], value: number) => {
    code.set(bytes, c);
    code.writeUInt32LE(value, c + bytes.length);
    c += bytes.length + 4;
  };
  const field = (name: Name, fill: () => void) => {
    if (without.includes(name)) return;
    imm([0x68], text(name));
    c += 0x20;
    fill();
    c += 0x90;
  };
  const offset = (name: Name, at: number) => at + (moved[name] ?? 0);
  // the three ways the compiler stores a byte: at an address, from al, and at an address plus a register
  Object.entries(MAP).forEach(([name, at], i) =>
    field(name as Name, () => imm([[0x88, 0x97], [0xa2], [0x88, 0x15]][i % 3]!, BASE + AT.map + offset(name as Name, at))),
  );
  for (const [name, at] of Object.entries(OBJ)) field(name as Name, () => imm([0x88, 0x8f], BASE + AT.obj + offset(name as Name, at)));
  for (const [name, at] of Object.entries(GAME)) field(name as Name, () => imm([0x89, 0x87], offset(name as Name, at)));
  text(version);

  const head = Buffer.alloc(0x400);
  head.write("MZ");
  head.writeUInt32LE(0x80, 0x3c);
  head.writeUInt32LE(0x4550, 0x80);
  head.writeUInt16LE(machine, 0x84);
  head.writeUInt16LE(3, 0x86);
  head.writeUInt32LE(0x69e7a000, 0x88);
  head.writeUInt16LE(0xe0, 0x94);
  head.writeUInt32LE(BASE, 0x80 + 52);
  head.writeUInt32LE(0x24000, 0x80 + 0x50);
  const part = (i: number, name: string, va: number, vn: number, at: number, n: number, flags: number) => {
    const s = 0x80 + 24 + 0xe0 + 40 * i;
    head.write(name, s);
    [vn, va, n, at].forEach((x, k) => head.writeUInt32LE(x, s + 8 + 4 * k));
    head.writeUInt32LE(flags, s + 36);
  };
  part(0, ".text", 0x1000, code.length, 0x400, code.length, 0x60000020);
  part(1, ".rdata", 0x2000, texts.length, 0x1400, texts.length, 0x40000040);
  part(2, ".data", DATA, DATA_N, 0x1c00, 0, 0xc0000040);
  return Buffer.concat([head, code, texts]);
}
