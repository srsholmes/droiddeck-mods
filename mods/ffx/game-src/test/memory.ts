/** A made-up Final Fantasy X in memory, laid out as game-src/addr.h says. No data from the game. */
import { memoryFile } from "@mods/cli/testing";

const BASE = 0x00e00000; // where plat_fake.c says FFX.exe is
const at = (address: number) => BASE + address - 0x00400000;
const SAVE = 0x0112ca90;
export const GAME = { stamp: 0x6aa2219c, size: 0x0237d000 };

const gives = (id: number) => [0xae, id, 0xd8, 0x15b];
/** The ways a chest of the game remembers in variable 0 that it was opened: steps as pairs of code and number. */
const CHEST: Record<string, { mark: number; loads: (number | null)[]; opens: (number | null)[] }> = {
  "at once": { mark: 0x10, loads: [], opens: [...gives(42), 0x9f, 0, 0xae, 0x10, 0x03, null, 0xa0, 0] },
  "a whole byte": { mark: 1, loads: [0x9f, 0, 0xae, 1, 0x06, null], opens: [...gives(42), 0xae, 1, 0xa0, 0] },
  "a byte before": { mark: 1, loads: [], opens: [0xae, 1, 0xa0, 0, 0xae, 1, ...gives(42)] },
  "one of two": {
    mark: 0x10,
    loads: [0x9f, 0, 0xae, 0x10, 0x05, null],
    opens: [...gives(42), ...gives(43), ...Array.from({ length: 100 }, (_, i) => (i % 2 ? 0 : 0xae)), 0x9f, 0, 0xae, 0x10, 0x03, null, 0xa0, 0],
  },
  "a mark nobody looks at": {
    mark: 0x10,
    loads: [],
    opens: [...gives(42), ...Array.from({ length: 100 }, (_, i) => (i % 2 ? 0 : 0xae)), 0x9f, 0, 0xae, 0x10, 0x03, null, 0xa0, 0],
  },
};

export interface Actor {
  slot: number;
  name?: string;
  hp: number;
  maxHp: number;
  mp?: number;
  /** absorbs, immune, resists, weak: 1 fire, 2 ice, 4 thunder, 8 water, 16 holy */
  elements?: [number, number, number, number];
  hidden?: boolean;
  /** Coming in at the start of a fight: the game has not switched it on. */
  arriving?: boolean;
  scanned?: boolean;
  /** The turn list's picture, 0x14 "mon" or 0x15 "Boss", and the letter's number. */
  mark?: [number, number];
  /** Party side: rows of the commands it has learned. */
  spells?: number[];
}

export class Memory {
  private regions = new Map<number, Buffer>();

  constructor({ stamp, size } = GAME) {
    const exe = this.region(BASE, 0x400);
    exe.write("MZ");
    exe.writeUInt32LE(0x80, 0x3c);
    exe.writeUInt32LE(0x4550, 0x80);
    exe.writeUInt32LE(stamp, 0x88);
    exe.writeUInt32LE(size, 0x80 + 0x50);
    this.region(at(0x0112a8e0), 0x9ba0).fill(0xff, 0x120, 0x1a0); // the big block; an empty turn list
    this.region(at(0x00ccb990), 0x44);
    this.region(at(0x01325ba0), 0x4c);
    this.region(at(0x0193bf80), 4);
    this.region(at(0x01869eb0), 4);
    this.region(at(0x00c421d8), 4).writeUInt32LE(1);
    for (const a of [0x00ce82b4, 0x0133d6e0, 0x018763e0]) this.region(at(a), 4);
    this.region(at(0x012fb7cc), 0x130);
    this.region(at(0x02310ea0), 0x2b);
    this.region(at(0x023cc08c), 8);
    this.region(at(0x0133c950), 0x8a6);
  }

  region(address: number, size: number): Buffer {
    const bytes = Buffer.alloc(size);
    this.regions.set(address, bytes);
    return bytes;
  }

  /** The bytes at an address inside a region made before. */
  bytes(address: number): Buffer {
    for (const [start, b] of this.regions) if (address >= start && address < start + b.length) return b.subarray(address - start);
    throw new Error(`nothing at ${address.toString(16)}`);
  }
  game(address: number): Buffer {
    return this.bytes(at(address));
  }
  forget(address: number) {
    this.regions.delete(address);
  }

  title() {
    this.game(0x00ccb990).writeUInt32LE(0x17);
  }

  /** A loaded save: a room, its name, and characters with the spells they know. */
  field(room: number, area: string, members: { slot: number; name: string; hp: number; mp: number; spells?: number[] }[]) {
    this.game(0x00ccb990).writeUInt32LE(1);
    this.game(SAVE).writeUInt16LE(room);
    this.game(SAVE + 0xbec).writeUInt16LE(1000);
    this.game(SAVE + 0x0e).writeUInt16LE(1);
    const words = this.region(0x20000000, 0x100);
    words.writeUInt16LE(8, 0); // two names of 4 bytes each: their places
    words.writeUInt16LE(0x10, 4);
    text(words.subarray(0x10), area);
    this.region(0x20001000, 0x40).writeUInt32LE(0x20000000, 0x2c);
    this.game(0x01869eb0).writeUInt32LE(0x20001000);
    this.game(0x011307e8).fill(0xff, 0, 8);
    members.forEach((m, i) => {
      this.game(0x011307e8).writeUInt8(m.slot, i);
      const r = this.game(0x0113205c + m.slot * 0x94);
      [m.hp, m.mp, m.hp, m.mp].forEach((n, k) => r.writeUInt32LE(n, 0x1c + 4 * k));
      for (const s of m.spells ?? []) r[0x3e + (s >> 3)]! |= 1 << (s & 7);
      text(this.game(0x01132ddc + m.slot * 0x14), m.name);
    });
  }

  /** The name of area 0, at most 7 letters. The one field() names is area 1. */
  otherArea(name: string) {
    text(this.bytes(0x20000008), name);
  }
  /** Walks on into another room, in the area of this number. */
  goTo(room: number, area: number) {
    this.game(SAVE).writeUInt16LE(room);
    this.game(SAVE + 0x0e).writeUInt16LE(area);
  }

  /** The fight is over: its flag goes, the records stay as the game leaves them. */
  battleOver() {
    this.game(0x0112a8e0).writeUInt8(0);
    this.game(0x0112aa00).fill(0xff, 0, 128);
  }

  battle(party: Actor[], enemies: Actor[], turns: number[], aim?: number) {
    this.game(0x0112a8e0).writeUInt8(1);
    this.game(0x011334d4).writeUInt32LE(0x21000000);
    this.game(0x01134468).writeUInt32LE(0x22000000);
    const put = (r: Buffer, a: Actor) => {
      r.writeUInt32LE(a.maxHp, 0x594);
      r.writeUInt32LE(a.hp, 0x5d0);
      r.writeUInt32LE(a.mp ?? 0, 0x5d4);
      a.elements?.forEach((bits, i) => r.writeUInt8(bits, 0x5da + i));
      if (a.scanned) r.writeUInt16LE(1, 0x616);
      a.mark?.forEach((byte, i) => r.writeUInt8(byte, 0x5c2 + i));
      if (!a.hidden && !a.arriving) r.writeUInt8(1, 0xdd2);
      if (a.name) text(r.subarray(0x50), a.name);
      if (!a.arriving) r.writeUInt8(1, 0xdc8);
    };
    const p = this.region(0x21000000, 18 * 0xf90);
    const e = this.region(0x22000000, 8 * 0xf90);
    for (const a of party) {
      put(p.subarray(a.slot * 0xf90), a);
      if (a.name) text(this.game(0x01132ddc + a.slot * 0x14), a.name);
      for (const s of a.spells ?? []) this.game(0x0113205c + a.slot * 0x94 + 0x3e)[s >> 3]! |= 1 << (s & 7);
    }
    for (const a of enemies) put(e.subarray(a.slot * 0xf90), a);
    this.game(0x0112aa00).fill(0xff, 0, 128);
    turns.forEach((who, i) => {
      this.game(0x0112aa00).writeUInt8(who, i * 4);
      this.game(0x0112aa00).writeUInt16LE(i * 3, i * 4 + 2);
    });
    if (aim !== undefined) {
      this.game(0x023cc08c).writeUInt32LE(1);
      this.game(0x0133c950).writeUInt8(1, 2);
      this.game(0x0133d1f4).writeUInt16LE(20 + aim);
      this.game(0x0133d178).writeUInt32LE((1 << (20 + aim)) >>> 0);
    }
  }

  /** One square of path, you, a goal, and a chest whose script sets bit 0x10 of byte 5. leader: the model you walk as, 1 Tidus. own: what the goal's script made of its mark. */
  map(opened: boolean, leader = 1, marks: string = "at once", own = 0) {
    const sys = this.region(0x23000000, 8);
    sys.writeUInt32LE(0x23001000, 4);
    this.region(0x23001000, 0x74).writeUInt32LE(0x23002000, 0);
    const model = this.region(0x23002000, 0x100);
    model.writeUInt32LE(0x23003000, 0x14);
    [0, 5, 10, 15].forEach((i) => model.writeFloatLE(1, 0xc0 + 4 * i));
    const mesh = this.region(0x23003000, 0x20 + 0x10 + 2 * 0x14 + 0x10 + 4 * 6);
    const points = 0x20 + 0x10 + 2 * 0x14 + 0x10;
    mesh.writeUInt32LE(points, 8);
    mesh.writeUInt16LE(1, 0x10);
    mesh.writeUInt16LE(4, 0x12);
    mesh.writeInt16LE(2, 0x22);
    [0, 1, 2, 0, 2, 3].forEach((v, i) => mesh.writeUInt16LE(v, 0x30 + Math.floor(i / 3) * 0x14 + 0xc + 2 * (i % 3)));
    [-100, 0, -100, 100, 0, -100, 100, 0, 100, -100, 0, 100].forEach((v, i) => mesh.writeInt16LE(v, points + 2 * i));

    const chest = CHEST[marks]!;
    const ev = this.region(0x24000000, 0x800);
    const code = 0x200;
    const script = [
      [0xae, leader, 0xd8, 1], // you
      [0xae, 0x5002, 0xd8, 1], // looks like a chest
      chest.loads,
      chest.opens,
    ].flat();
    const length = (steps: (number | null)[]) => steps.reduce<number>((n, o, i) => n + (i % 2 ? 0 : o! >= 0x80 ? 3 : 1), 0);
    const opens = 12 + length(chest.loads);
    let end = code;
    for (let i = 0; i < script.length; i += 2) {
      ev.writeUInt8(script[i]!, end++);
      if (script[i]! >= 0x80) end = ev.writeUInt16LE(script[i + 1]!, end);
    }
    ev.writeUInt32LE(end - code, 0);
    ev.writeUInt32LE(0x400, 0x2c);
    ev.writeUInt32LE(code, 0x30);
    ev.writeUInt16LE(3, 0x34);
    const worker = 0x80; // of worker 2, the chest; the goal has no code of its own
    ev.writeUInt32LE(0x100, 0x38);
    ev.writeUInt32LE(worker, 0x40);
    ev.writeUInt16LE(1, 0x100 + 2);
    ev.writeUInt32LE(0x180, 0x100 + 20);
    ev.writeUInt32LE(5, 0x180);
    ev.writeUInt16LE(2, worker + 8);
    ev.writeUInt32LE(0x700, worker + 32); // far behind the code, as in the game's own files
    ev.writeUInt32LE(6, 0x700); // the chest's code comes after yours: as the area loads,
    ev.writeUInt32LE(opens, 0x704); // and as you open it
    ev.writeUInt16LE(1, 0x100 + 8);
    ev.writeUInt32LE(0x708, 0x100 + 32);
    ev.writeUInt32LE(0x710, 0x10);
    ev.writeFloatLE(0.5, 0x400 + 0x14);
    ev.writeUInt32LE(0x500, 0x400 + 0x18);
    ev.writeUInt32LE(2, 0x500);
    ev.writeUInt32LE(0x800, 0x504);
    ev.writeUInt32LE(0x2000, 0x50c);
    ev.writeUInt16LE(1, 0x510);

    this.region(0x25010000, 4);
    const workers = this.region(0x25000000, 3 * 0xb58);
    [
      [-80, -80],
      [80, 80],
      [50.25, 0],
    ].forEach(([x, z], i) => {
      const w = workers.subarray(i * 0xb58);
      w.writeUInt32LE(0x25010000, 0);
      w.writeUInt16LE(1 << 11, 0x36);
      w.writeUInt32LE(i === 1 ? own : 0, 0xbc);
      w.writeFloatLE(x!, 0x558);
      w.writeFloatLE(z!, 0x560);
    });
    const ctrl = this.game(0x01325ba0);
    ctrl.writeUInt8(1, 0);
    ctrl.writeUInt16LE(3, 0x0c);
    ctrl.writeUInt16LE(3, 0x10);
    ctrl.writeUInt32LE(0x25000000, 0x1c);
    ctrl.writeUInt32LE(0x24000000, 0x48);
    this.game(0x0193bf80).writeUInt32LE(0x23000000);
    if (opened) this.game(SAVE + 0x1ec + 5).writeUInt8(chest.mark);
  }

  file(): Buffer {
    return memoryFile(this.regions);
  }
}

/** The bytes that differ between two files of the same regions: their address in the game, in hex, and what is there now. */
export function changed(before: Buffer, now: Buffer): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < before.length;) {
    const start = Number(before.readBigUInt64LE(i));
    const size = before.readUInt32LE(i + 8);
    i += 12;
    for (let k = 0; k < size; k++) if (before[i + k] !== now[i + k]) out[(start + k - BASE + 0x00400000).toString(16)] = now[i + k]!;
    i += size;
  }
  return out;
}

/** The game's own letters. */
function text(to: Buffer, s: string) {
  const code = (c: string) => {
    if (c >= "0" && c <= "9") return 0x30 + Number(c);
    if (c >= "A" && c <= "Z") return 0x50 + c.charCodeAt(0) - 65;
    if (c >= "a" && c <= "z") return 0x70 + c.charCodeAt(0) - 97;
    return 0x3a + " !\"#$%&'()*+,-./:;<=>?".indexOf(c);
  };
  [...s].forEach((c, i) => to.writeUInt8(code(c), i));
  to.writeUInt8(0, s.length);
}
