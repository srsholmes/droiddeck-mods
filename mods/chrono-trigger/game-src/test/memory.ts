/** A made-up Chrono Trigger in memory, laid out as game-src/addr.h says. No data from the game. */

const EXE = 0x00400000; // where plat_fake.c says the two modules are
const DLL = 0x10000000;
const CANVAS = 0x20000000;
const DIRECTOR = 0x21000000;
const SCENE = 0x21001000;
const LIST = 0x21002000;
const CHILD = 0x21003000;
const IMPL = 0x21004000;
const LAYER = 0x21006000;
const LONG_NAME = 0x21007000;
export const GAME = { stamp: 0x64cc707f, size: 0x455000 };
const KIND = { field: 0x3a0300, world: 0x3aea8c, menu: 0x3b6670, title: 0x3b7c30, unknown: 0x3b2b38 };

export interface Person {
  id: number;
  name?: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  techs: number;
}

export class Memory {
  private regions = new Map<number, Buffer>();

  constructor({ stamp, size } = GAME) {
    this.module(EXE, stamp, size);
    this.module(DLL, 0x64c092df, 0x8fe000);
    this.region(EXE + 0x41b4c4, 4).writeUInt32LE(CANVAS);
    this.region(DLL + 0x87d47c, 4).writeUInt32LE(DIRECTOR);
    this.region(DIRECTOR, 0x100).writeUInt32LE(SCENE, 0xac);
    this.region(SCENE, 0x200);
    this.region(LIST, 64);
    this.region(CHILD, 0x300).writeUInt32LE(IMPL, 0x290);
    this.region(IMPL, 0xd00);
    this.region(LAYER, 4).writeUInt32LE(EXE + 0x39dd54);
    this.region(LONG_NAME, 64);
    this.region(CANVAS, 0x1a300);
    for (let i = 0; i < 9; i++) this.canvas(0x1324c + 4 * i).writeUInt32LE(0x80);
    for (let i = 0; i < 8; i++) this.canvas(0x1463c + 4 * i).writeUInt32LE(0xffff);
    this.screen("title");
  }
  private module(at: number, stamp: number, size: number) {
    const m = this.region(at, 0x400);
    m.write("MZ");
    m.writeUInt32LE(0x80, 0x3c);
    m.writeUInt32LE(0x4550, 0x80);
    m.writeUInt32LE(stamp, 0x88);
    m.writeUInt32LE(size, 0xd0);
  }
  region(address: number, size: number): Buffer {
    const bytes = Buffer.alloc(size);
    this.regions.set(address, bytes);
    return bytes;
  }
  forget(what: "canvas" | "director" | "fighters") {
    if (what === "fighters") return void this.regions.set(CANVAS, this.canvas(0).subarray(0, 0x15ba0));
    this.regions.delete(what === "canvas" ? CANVAS : DIRECTOR);
  }
  canvas(at: number): Buffer {
    return this.regions.get(CANVAS)!.subarray(at);
  }

  /** What the running scene holds, the first one lowest. */
  screen(...kinds: (keyof typeof KIND)[]) {
    this.regions.get(SCENE)!.writeUInt32LE(LIST, 0x160);
    this.regions.get(SCENE)!.writeUInt32LE(LIST + 4 * kinds.length, 0x164);
    kinds.forEach((kind, i) => {
      const at = kind === "field" ? CHILD : 0x22000000 + 0x100 * i;
      if (kind !== "field") this.region(at, 4);
      this.regions.get(at)!.writeUInt32LE(EXE + KIND[kind]);
      this.regions.get(LIST)!.writeUInt32LE(at, 4 * i);
    });
  }
  people(list: Person[]) {
    list.forEach((p, k) => {
      const r = this.canvas(0x30 + p.id * 0x120);
      [p.maxHp, p.hp, p.maxMp, p.mp].forEach((n, i) => r.writeUInt32LE(n, 0x10 + 4 * i));
      r.writeUInt32LE(p.level, 0x40);
      this.canvas(0x1854 + 4 * p.id).writeUInt32LE(p.techs);
      this.canvas(0x1324c + 4 * k).writeUInt32LE(p.id);
      const name = Buffer.from(p.name ?? "");
      const s = this.canvas(0x1908 + 24 * p.id);
      s.fill(0, 0, 24);
      if (name.length < 16) name.copy(s);
      else (name.copy(this.regions.get(LONG_NAME)!), s.writeUInt32LE(LONG_NAME));
      s.writeUInt32LE(name.length, 0x10);
      s.writeUInt32LE(name.length < 16 ? 15 : 31, 0x14);
    });
  }
  room(id: number) {
    this.canvas(0x120c0).writeUInt32LE(id);
  }
  story(counter: number, flags: Record<number, number> = {}) {
    this.canvas(0x110b0).writeUInt32LE(counter);
    for (const [byte, value] of Object.entries(flags)) this.canvas(0x110b0 + 4 * (Number(byte) + 1)).writeUInt32LE(value);
  }
  battle(foes: { id: number; hp: number; maxHp: number; elements: number[]; shown?: boolean }[] | null) {
    const impl = this.regions.get(IMPL)!;
    impl.writeUInt32LE(foes ? 1 : 0, 0xb80);
    impl.writeUInt32LE(foes ? LAYER : 0, 0xc00);
    if (!foes) return;
    for (let i = 0; i < 3; i++) {
      const id = this.canvas(0x1324c + 4 * i).readUInt32LE();
      if (id > 6) continue;
      const p = this.canvas(0x30 + id * 0x120);
      const f = this.canvas(0x15ba0 + 0x80 * i);
      [p.readUInt32LE(0x14), p.readUInt32LE(0x10), p.readUInt32LE(0x1c), p.readUInt32LE(0x18)].forEach((n, k) => f.writeUInt16LE(n, 3 + 2 * k));
    }
    this.canvas(0x1a20c).writeUInt32LE(1);
    foes.forEach((e, i) => {
      const f = this.canvas(0x15ba0 + 0x80 * (3 + i));
      f.writeUInt16LE(e.hp, 3);
      f.writeUInt16LE(e.maxHp, 5);
      Buffer.from(e.elements).copy(f, 0x3f);
      this.canvas(0x1463c + 4 * i).writeUInt32LE(e.id);
      this.canvas(0x1a1e0 + 4 * (3 + i)).writeUInt32LE(e.shown ? 1 : 0);
    });
  }
  file(): Buffer {
    return Buffer.concat(
      [...this.regions].map(([address, bytes]) => {
        const head = Buffer.alloc(8);
        head.writeUInt32LE(address);
        head.writeUInt32LE(bytes.length, 4);
        return Buffer.concat([head, bytes]);
      }),
    );
  }
}
