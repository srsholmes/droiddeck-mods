/** A made-up Final Fantasy XII in memory, laid out as game-src/addr.h says. No data from the game. */
import { memoryFile } from "@mods/cli/testing";

export const BASE = 0x7ff612340000; // where plat_fake.c puts a 64-bit game
export const STAMP = 1573552087;
const at = (address: number) => BASE + address - 0x120000;
const SAVE = 0x21b290c;
const HEAP = 0x5000000;
export const ORIGIN = [-100, 40] as const;

export interface Person {
  id: number;
  hp?: number;
  maxHp?: number;
  mp?: number;
  maxMp?: number;
  level?: number;
  status?: number;
  joined?: boolean;
  jobs?: number[];
  lp?: number;
  licences?: number[];
  gear?: number[];
}
export interface Foe {
  hp: number;
  maxHp: number;
  level?: number;
  weak?: number;
}

export class Memory {
  private regions: [number, Buffer][] = [];
  readonly save: Buffer;
  readonly globals: Buffer;
  readonly navi: Buffer;
  readonly targeting: Buffer;
  private readonly bound: Buffer;
  private readonly handles: Buffer;
  private readonly seen: Buffer;
  readonly actors: Buffer;
  private readonly nav: Buffer;

  constructor(stamp = STAMP) {
    const exe = this.region(BASE, 0x400);
    exe.write("MZ");
    exe.writeUInt32LE(0x80, 0x3c);
    exe.writeUInt32LE(0x4550, 0x80);
    exe.writeUInt32LE(stamp, 0x88);
    this.pointer(0x2ebf190, 0);
    this.save = this.region(at(SAVE), 0x7388);
    this.globals = this.region(at(0x2165480), 0x534);
    this.navi = this.region(at(0x2b45800), 0x270);
    this.bound = this.region(at(0x2b476b8), 4);
    this.handles = this.region(at(0x2098e10), 0xca8);
    this.pointer(0x20927c0, at(0x216c480));
    this.seen = this.region(at(0x216c480) + 0x224, 0x181 * 32);
    this.actors = this.region(at(0x208e688), 0x1c);
    this.targeting = this.region(at(0x2089340), 1);
    this.targeting[0] = 0x10;
    this.pointer(0x2add100, HEAP);
    this.nav = this.region(HEAP, 8 + 3 * 400);
    this.nav.write("NAV");
    this.nav.writeUInt32LE(400, 4);
    this.title();
  }

  private region(address: number, size: number): Buffer {
    const bytes = Buffer.alloc(size);
    this.regions.push([address, bytes]);
    return bytes;
  }
  private pointer(address: number, to: number) {
    this.region(at(address), 8).writeBigUInt64LE(BigInt(to));
  }
  private set(address: number, to: number) {
    this.regions.find(([a]) => a === at(address))![1].writeBigUInt64LE(BigInt(to));
  }

  /** leftover: back from playing; the save is still in memory, and the area is none instead of the title's */
  title(leftover = false) {
    if (!leftover) this.set(0x2ebf190, 0);
    this.globals.writeInt32LE(leftover ? 0 : 12, 0x44);
  }

  /** A loaded save with these people on the field; everybody else is empty. */
  play(area: number, field: Person[], waiting: Person[] = [], leader = field[0]!.id) {
    this.set(0x2ebf190, at(SAVE));
    this.save.fill(0);
    this.save.writeUInt32LE(0x05071901, 0);
    this.save.fill(0xff, 0x5b10, 0x5b10 + 6 * 0x9c);
    this.save.fill(0xff, 0x5a5a, 0x5a62);
    this.save[0x5aa4] = leader;
    for (let id = 0; id < 0x28; id++) {
      this.save.fill(0xff, 8 + id * 0x1c8 + 0x50, 8 + id * 0x1c8 + 0x5a);
      this.save.fill(0xff, 8 + id * 0x1c8 + 0x1c3, 8 + id * 0x1c8 + 0x1c5);
    }
    field.forEach((p, i) => {
      this.save.writeUInt16LE(p.id, 0x5a5a + 2 * i);
      this.person(p);
    });
    waiting.forEach((p) => this.person(p));
    this.enter(area);
  }

  person({ id, hp = 100, maxHp = 100, mp = 20, maxMp = 20, level = 5, status = 0, joined = true, jobs = [], lp = 0, licences = [], gear = [] }: Person) {
    const r = this.save.subarray(8 + id * 0x1c8, 8 + (id + 1) * 0x1c8);
    r[0] = joined ? 8 : 0;
    r.writeInt32LE(maxHp, 0x24);
    r.writeUInt16LE(maxMp, 0x28);
    r.writeUInt32LE(status, 0x3c);
    r.writeInt32LE(hp, 0x48);
    r.writeUInt16LE(mp, 0x4c);
    gear.forEach((g, i) => r.writeUInt16LE(g, 0x50 + 2 * i));
    r.writeUInt32LE(lp, 0x190);
    for (const l of licences) r[0x194 + (l >> 3)]! |= 1 << (l & 7);
    r[0x1c2] = level;
    jobs.forEach((j, i) => (r[0x1c3 + i] = j));
  }

  gambit(id: number, set: number, slot: number, when: number, act: number, on = true) {
    const s = 0x5b10 + id * 0x9c + set * 0x34;
    if (this.save.readUInt16LE(s + 0x30) === 0xffff) this.save.writeUInt16LE(0, s + 0x30);
    this.save.writeUInt16LE(when, s + 4 * slot);
    this.save.writeUInt16LE(act, s + 4 * slot + 2);
    if (on) this.save.writeUInt16LE(this.save.readUInt16LE(s + 0x30) | (1 << slot), s + 0x30);
    this.save.writeUInt32LE(set, 0x7370 + 4 * id);
  }

  /** The area and its place in the record of explored ground; null: the game keeps none. */
  enter(area: number, slot: number | null = 5) {
    this.globals.writeInt32LE(area, 0x44);
    if (area >= 0) this.nav.writeUInt16LE(slot ?? 0xfff, 8 + 3 * area);
    this.bound.writeInt32LE(area);
    this.navi.writeFloatLE(ORIGIN[0], 0);
    this.navi.writeFloatLE(ORIGIN[1], 4);
  }
  stand(x: number, z: number, w = 1) {
    this.navi[0x200] = 1;
    [x, 3, z, w].forEach((n, i) => this.navi.writeFloatLE(n, 0x10 + 4 * i));
  }
  explored(slot: number, bytes: number[]) {
    Buffer.from(bytes).copy(this.seen, slot * 32);
  }
  /** What the game's own map holds of the area you are in: 1024 by 512 pixels. */
  fresh(bytes: number[], bound?: number) {
    Buffer.from(bytes).copy(this.navi, 0x178);
    this.navi[0x200] = 1;
    this.navi.writeBigUInt64LE(BigInt(at(0x2b45978)), 0x250);
    [1024, 512, 16, 8, 2].forEach((n, i) => this.navi.writeUInt16LE(n, 0x258 + 2 * i));
    if (bound !== undefined) this.bound.writeInt32LE(bound);
  }
  story(flags: number[], scenario: number, exit: number) {
    for (const f of flags) this.globals[0x4f4 + (f >> 3)]! |= 1 << (f & 7);
    this.handles[0x10] = 1;
    this.handles.writeBigUInt64LE(BigInt(HEAP + 0x10000), 0);
    this.handles.writeBigUInt64LE(BigInt(HEAP + 0x10100), 0x48);
    this.region(HEAP + 0x10000, 0x80).writeInt16LE(exit, 0x7e);
    this.region(HEAP + 0x10100, 2).writeUInt16LE(scenario);
  }
  quest(id: number, stage: number, bank = 0) {
    this.globals[32 * bank + (id >> 3)]! |= 1 << (id & 7);
    this.globals[0xe4 + id - 128] = stage;
  }

  /** Puts the people in the pool of actors and lets some of them aim. The handles are of class 1. */
  aims(
    aim: { by: number; at: number }[],
    foes: Foe[],
    { stale = false, people = [0, 1, 2, 3], twice }: { stale?: boolean; people?: number[]; twice?: number } = {},
  ) {
    const pool = HEAP + 0x20000;
    this.actors.writeBigUInt64LE(BigInt(pool), 0);
    this.actors.writeInt32LE(60, 0x18);
    const actors = this.region(pool, 60 * 0xf50);
    const place = (i: number) => 50 - i * 9; // spread, so finding them all takes more than one look
    people.forEach((id, i) => actors.writeBigUInt64LE(BigInt(at(SAVE) + 8 + id * 0x1c8), place(i) * 0xf50 + 0x698));
    if (twice !== undefined) actors.writeBigUInt64LE(BigInt(at(SAVE) + 8 + twice * 0x1c8), 59 * 0xf50 + 0x698); // a leftover, aiming at nobody
    const list = HEAP + 0x80000;
    const manager = this.handles.subarray(0x288, 0x510);
    manager.writeBigUInt64LE(1n, 0);
    manager.writeBigUInt64LE(BigInt(list), 8);
    manager[0x10] = 1;
    manager.writeInt32LE(16, 0x20);
    const entries = this.region(list, 8 + 8 * 16);
    entries.writeInt32LE(16, 0);
    foes.forEach((f, i) => {
      const [wrapper, record] = [HEAP + 0x90000 + i * 0x100, HEAP + 0xa0000 + i * 0x200];
      entries.writeBigUInt64LE(BigInt(wrapper), 8 + 8 * i);
      const w = this.region(wrapper, 0x38);
      w.writeUInt16LE(stale ? 9 : 3, 0x16);
      w.writeBigUInt64LE(BigInt(pool + (55 + i) * 0xf50), 0x30);
      actors.writeBigUInt64LE(BigInt(record), (55 + i) * 0xf50 + 0x698);
      const r = this.region(record, 0x1c8);
      r[5] = 1;
      r.writeInt32LE(f.maxHp, 0x24);
      r.writeInt32LE(f.hp, 0x48);
      r[0x40] = f.weak ?? 0;
      r[0x1c2] = f.level ?? 7;
    });
    for (const a of aim) actors.writeUInt32LE((3 << 20) | (1 << 16) | a.at, place(people.indexOf(a.by)) * 0xf50 + 0x710);
  }

  licences(nodes: number[][]) {
    const [desc, tables, data] = [HEAP + 0xc0000, HEAP + 0xc1000, 0x40];
    this.pointer(0x2ebf038, desc);
    this.pointer(0x1f83530, tables);
    const d = this.region(desc, 16);
    d.writeUInt16LE(nodes.length, 4);
    d.writeUInt16LE(24, 8);
    d.writeUInt32LE(data, 12);
    const rows = this.region(tables + data, nodes.length * 24).fill(0xff);
    nodes.forEach(([cost, type, rule, ...grants], i) => {
      rows.set([cost!, type!, rule!], i * 24 + 4);
      grants.forEach((g, k) => rows.writeUInt16LE(g, i * 24 + 8 + 2 * k));
    });
  }

  /** Where the game says its record of explored ground is. */
  seenAt(address: number) {
    this.set(0x20927c0, address);
  }
  /** The same without one block, as when it can't be read. */
  without(address: number): Memory {
    const other: Memory = Object.create(this);
    other.regions = this.regions.filter(([a]) => a !== at(address));
    return other;
  }

  file(): Buffer {
    return memoryFile(this.regions);
  }
}
