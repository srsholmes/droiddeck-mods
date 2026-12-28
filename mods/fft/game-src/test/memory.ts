/** A made-up game in memory and a made-up program file, laid out as game-src/addr.h says. Nothing in them is from the game. */

const BASE = 0x7ff612340000n; // where plat_fake.c says the program is loaded: above 4 GB, as the real one
const STAMP = 0x6a5e4a1b;
const SIZE = 0x03f9e000;
const FLAG = 0x1853c08;
const UNITS = 0x1853ce0;
const ROSTER = 0x11a7d10;
const PHASE = 0x186b044;
const GIL = 0xd40110;
const LEFT = 0xd3a848;

export interface FakeUnit {
  who?: number;
  name?: number;
  job?: number;
  enemy?: boolean;
  guest?: boolean;
  gender?: number;
  sign?: number;
  hp: number;
  maxHp?: number;
  speed?: number;
  ct?: number;
  acting?: boolean;
  next?: boolean;
  status?: number[];
  wears?: number[];
  casting?: [ability: number, ticks: number];
}

export class Memory {
  private regions = new Map<number, Buffer>();

  constructor(stamp = STAMP) {
    const exe = this.region(0, 0x400);
    header(exe, stamp);
    this.region(FLAG, UNITS - FLAG + 21 * 0x200);
    for (let i = 0; i < 21; i++) this.unitAt(i).writeUInt8(0xff, 1);
    this.region(ROSTER, 50 * 0x258);
    for (let i = 0; i < 50; i++) this.at(ROSTER + i * 0x258).writeUInt8(0xff, 1);
    this.region(PHASE, 4);
    this.region(GIL, 4);
    this.region(LEFT, 4);
  }

  private region(address: number, size: number): Buffer {
    const bytes = Buffer.alloc(size);
    this.regions.set(address, bytes);
    return bytes;
  }
  private at(address: number): Buffer {
    for (const [start, b] of this.regions) if (address >= start && address < start + b.length) return b.subarray(address - start);
    throw new Error(`nothing at ${address.toString(16)}`);
  }
  unitAt(slot: number) {
    return this.at(UNITS + slot * 0x200);
  }
  forget(what: "units") {
    this.regions.delete({ units: FLAG }[what]);
  }

  flag(value: number) {
    this.at(FLAG).writeUInt32LE(value);
    return this;
  }
  /** Why the game left the battlefield; 0 while it is there. */
  left(value: number) {
    this.at(LEFT).writeUInt32LE(value);
    return this;
  }
  gil(value: number) {
    this.at(GIL).writeUInt32LE(value);
    return this;
  }

  member(
    place: number,
    m: {
      who?: number;
      job: number;
      gender?: number;
      sign?: number;
      level: number;
      exp?: number;
      name?: number;
      jobs?: Record<number, { jp?: number; total?: number; learned?: number }>;
    },
  ) {
    const b = this.at(ROSTER + place * 0x258);
    b.fill(0, 0, 0x258);
    b.writeUInt8(m.who ?? 0x80, 0);
    b.writeUInt8(place, 1);
    b.writeUInt8(m.job, 2);
    b.writeUInt8(m.gender ?? 0x80, 4);
    b.writeUInt8((m.sign ?? 0) << 4, 6);
    b.writeUInt8(m.exp ?? 0, 0x1c);
    b.writeUInt8(m.level, 0x1d);
    b.writeUInt8(70, 0x1e);
    b.writeUInt8(55, 0x1f);
    b.writeUInt16LE(m.name ?? 0, 0x230);
    for (const [job, j] of Object.entries(m.jobs ?? {})) {
      b.writeUIntBE(j.learned ?? 0, 0x32 + 3 * Number(job), 3);
      b.writeUInt16LE(j.jp ?? 0, 0x80 + 2 * Number(job));
      b.writeUInt16LE(j.total ?? 0, 0xae + 2 * Number(job));
    }
    return this;
  }

  unit(slot: number, u: FakeUnit) {
    const b = this.unitAt(slot);
    b.fill(0, 0, 0x200);
    b.writeUInt8(u.who ?? 0x80, 0);
    b.writeUInt8(slot, 1);
    b.writeUInt8(u.job ?? 0x4c, 3);
    b.writeUInt8(u.enemy ? 0x90 : u.guest ? 0x04 : 0x08, 5);
    b.writeUInt8(u.gender ?? 0x80, 6);
    b.writeUInt16LE((u.sign ?? 0) << 12, 8);
    const wears = u.wears ?? [];
    for (let i = 0; i < 7; i++) b.writeUInt16LE(wears[i] ?? 0xff, 0x1a + 2 * i);
    b.writeUInt8(12, 0x29);
    b.writeUInt16LE(u.hp, 0x30);
    b.writeUInt16LE(u.maxHp ?? u.hp, 0x32);
    b.writeUInt8(u.speed ?? 7, 0x40);
    b.writeUInt8(u.ct ?? 0, 0x41);
    b.set(u.status ?? [], 0x61);
    b.writeUInt8(u.casting ? u.casting[1] : 0xff, 0x18d);
    if (u.casting) {
      b.writeInt16LE(u.casting[0], 0x1a2);
      b.writeUInt8(b.readUInt8(0x61) | 0x08, 0x61);
    }
    b.writeUInt8(u.acting ? 1 : 0, 0x1b8);
    b.writeUInt32LE(u.next ? 0x400 : 0, 0x1f8);
    b.writeUInt16LE(u.name ?? 0, 0x1fc);
    return this;
  }

  /** What plat_fake.c reads: address (8 bytes), size (4 bytes), bytes, again and again. */
  file(): Buffer {
    return Buffer.concat(
      [...this.regions].flatMap(([address, bytes]) => {
        const head = Buffer.alloc(12);
        head.writeBigUInt64LE(BASE + BigInt(address), 0);
        head.writeUInt32LE(bytes.length, 8);
        return [head, bytes];
      }),
    );
  }
}

function header(b: Buffer, stamp: number) {
  b.write("MZ");
  b.writeUInt32LE(0x80, 0x3c);
  b.writeUInt32LE(0x4550, 0x80);
  b.writeUInt16LE(1, 0x86);
  b.writeUInt32LE(stamp, 0x88);
  b.writeUInt16LE(0xf0, 0x94);
  b.writeUInt32LE(SIZE, 0x80 + 0x50);
}

/** A program with just the pieces of code find.c looks for. `twice`, `moved`: spoil one of them. */
export function program(spoil?: "twice" | "moved"): Buffer {
  const text = 0x1000;
  const b = Buffer.alloc(0x2000, 0xcc);
  b.fill(0, 0, 0x400);
  header(b, STAMP);
  b.write(".text\0\0\0", 0x80 + 24 + 0xf0, "latin1");
  b.writeUInt32LE(text, 0x80 + 24 + 0xf0 + 12);
  b.writeUInt32LE(0x1c00, 0x80 + 24 + 0xf0 + 16);
  b.writeUInt32LE(0x400, 0x80 + 24 + 0xf0 + 20);
  let at = 0x400;
  const put = (code: string, address: number, place: number, end: number) => {
    Buffer.from(code.replaceAll(" ", ""), "hex").copy(b, at);
    if (address) b.writeUInt32LE(address - (text + at - 0x400 + end), at + place);
    at += 0x40;
  };
  const a = "00000000";
  const units = spoil === "moved" ? UNITS + 0x200 : UNITS;
  put(`488d05${a}48c1e1094803c87419b001`, units, 3, 7);
  put(`488d15${a}410fb6c180e13048c1e009`, UNITS, 3, 7);
  put(`4c8d1d${a}4183f8367205498bd5eb0d`, ROSTER, 3, 7);
  put(`4c8d05${a}41807801ff7408410fb600`, ROSTER, 3, 7);
  put(`8935${a}488d3d${a}ba76010000`, FLAG, 2, 6);
  put(`833d${a}0e0f84${a}e8${a}`, PHASE, 2, 7);
  put(`44892d${a}e8${a}f30f1005${a}b8001000`, LEFT, 3, 7);
  put(`44392d${a}bf0700000041bfff0000000f84`, LEFT, 3, 7);
  for (let i = 0; i < (spoil === "twice" ? 2 : 1); i++) put("41f783b70100000004000041 8bfa410fb603", 0, 0, 0);
  return b;
}
