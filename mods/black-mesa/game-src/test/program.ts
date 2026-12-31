/** Where a program would like to be loaded. In the made-up game it is somewhere else, as happens. */
export const WISH = 0x10000000;
const PARTS = { text: [0x1000, 0x2000, 0x60000020], rdata: [0x3000, 0x2000, 0x40000040], data: [0x5000, 0x2000, 0xc0000040] } as const;
type PartName = keyof typeof PARTS;
export const SIZE = 0x7000;

/** A made-up 32-bit Windows library, filled piece by piece. put() gives the address each piece gets. */
class Library {
  private readonly parts = { text: Buffer.alloc(0x2000, 0x90), rdata: Buffer.alloc(0x2000), data: Buffer.alloc(0x2000) };
  private readonly used = { text: 64, rdata: 16, data: 16 };
  constructor(private readonly machine: number) {}

  put(part: PartName, bytes: (number | { u32: number })[], align = 4): number {
    const flat = bytes.flatMap((b) => (typeof b === "number" ? [b] : [0, 8, 16, 24].map((s) => (b.u32 >>> s) & 255)));
    const at = Math.ceil(this.used[part] / align) * align;
    this.parts[part].set(flat, at);
    this.used[part] = at + flat.length + (part === "text" ? 8 : 0);
    return WISH + PARTS[part][0] + at;
  }
  words = (part: PartName, ...words: number[]) =>
    this.put(
      part,
      words.map((u32) => ({ u32 })),
    );
  string = (s: string, part: PartName = "rdata") => this.put(part, [0, ...Buffer.from(s, "latin1"), 0], 1) + 1;

  /** A class as the compiler names it, with its table of functions. */
  type(name: string, functions: number[]): number {
    const descriptor = this.put("data", [{ u32: 0 }, { u32: 0 }, ...Buffer.from(`${name}\0`)]);
    // the table of a part of it comes first, and is not the one
    const inner = this.words("rdata", 0, 1696, 0, descriptor, 0);
    this.words("rdata", inner, functions[0]!);
    const outer = this.words("rdata", 0, 0, 0, descriptor, 0);
    return this.words("rdata", outer, ...functions) + 4;
  }

  file(): Buffer {
    const head = Buffer.alloc(0x400);
    head.write("MZ");
    head.writeUInt32LE(0x80, 0x3c);
    head.writeUInt32LE(0x4550, 0x80);
    head.writeUInt16LE(this.machine, 0x84);
    head.writeUInt16LE(3, 0x86);
    head.writeUInt32LE(0x6af5b026, 0x88);
    head.writeUInt16LE(0xe0, 0x94);
    head.writeUInt32LE(WISH, 0x80 + 52);
    head.writeUInt32LE(SIZE, 0x80 + 80);
    Object.entries(PARTS).forEach(([name, [at, n, flags]], i) => {
      const s = 0x80 + 24 + 0xe0 + 40 * i;
      head.write(`.${name}`, s);
      [n, at, n, 0x400 + i * 0x2000].forEach((x, k) => head.writeUInt32LE(x, s + 8 + 4 * k));
      head.writeUInt32LE(flags, s + 36);
    });
    return Buffer.concat([head, this.parts.text, this.parts.rdata, this.parts.data]);
  }
}

/** Fields and where they are. The numbers of the real game are different ones; the helper must not mind. */
const PLACES = {
  m_iHealth: 0xa0,
  m_iAmmo: 0x700,
  m_hActiveWeapon: 0x7a4,
  m_Local: 0x800,
  m_bWearingSuit: 0x31,
  m_iPrimaryAmmoType: 0x55c,
  m_iSecondaryAmmoType: 0x560,
  m_iClip1: 0x564,
};
export type Name = keyof typeof PLACES;
const KIND: Record<Name, [kind: number, count: number]> = {
  m_iHealth: [5, 1],
  m_iAmmo: [5, 32],
  m_hActiveWeapon: [13, 1],
  m_Local: [10, 1],
  m_bWearingSuit: [6, 1],
  m_iPrimaryAmmoType: [5, 1],
  m_iSecondaryAmmoType: [5, 1],
  m_iClip1: [5, 1],
};

export interface ClientOptions {
  machine?: number;
  /** Fields this build does not name. */
  without?: (Name | "m_ArmorValue")[];
  /** Fields whose two lists do not agree. */
  torn?: Name[];
  /** All fields of the player lie this much further on, as after an update of the game. */
  moved?: number;
  /** How many bits of a handle say which thing it is. */
  bits?: number;
  player?: string;
}

export function client({ machine = 0x14c, without = [], torn = [], moved = 0, bits = 13, player = ".?AVC_BlackMesaPlayer@@" }: ClientOptions = {}) {
  const dll = new Library(machine);
  const inPlayer = ["m_iHealth", "m_iAmmo", "m_hActiveWeapon", "m_Local"];
  const places = Object.fromEntries(Object.entries(PLACES).map(([n, at]) => [n, at + (inPlayer.includes(n) ? moved : 0)])) as typeof PLACES;
  const armour = { base: 0x900 + moved, own: 0xa00 + moved };
  const insideMap = dll.words("data", 0, 0, dll.string("CPlayerLocalData"), 0);
  const entries = {} as Record<Name, number>;
  for (const [name, at] of Object.entries(places) as [Name, number][]) {
    if (without.includes(name)) continue;
    const text = dll.string(name);
    const [kind, count] = KIND[name];
    entries[name] = dll.words("data", kind, text, at, 0, count | 0x1000000, 0, 0, 0, name === "m_Local" ? insideMap : 0, 0, 0, 0, 0);
    // the list of every player's health, which is not ours
    if (name === "m_iHealth") dll.words("data", 5, text, 0x994, 0, 0x2000022, 0, 0, 0, 0, 0, 0, 0, 0);
    dll.put("text", [0x6a, 4, 0x68, { u32: at + (torn.includes(name) ? 4 : 0) }, 0x68, { u32: text }]);
  }
  dll.put("text", [0xc7, 0x05, { u32: insideMap + 4 }, { u32: 3 }, 0xc7, 0x05, { u32: insideMap }, { u32: (entries.m_bWearingSuit ?? 0) - 52 }, 0xc3]);
  if (!without.includes("m_ArmorValue")) {
    const text = dll.string("m_ArmorValue");
    for (const at of [armour.base, armour.own]) dll.put("text", [0x6a, 4, 0x68, { u32: at }, 0x68, { u32: text }]);
  }
  const nothing = dll.put("text", [0xc3]);
  const functions = dll.type(player, [nothing, nothing]);
  const list = dll.words("data", 0);
  // prettier-ignore
  dll.put("text", [
    0x8b, 0x91, { u32: places.m_hActiveWeapon }, 0x83, 0xfa, 0xff, 0x74, 0x1d, 0xa1, { u32: list }, 0x8b, 0xca,
    0x81, 0xe1, { u32: 2 ** bits - 1 }, 0xc1, 0xea, bits, 0x03, 0xc9, 0x39, 0x54, 0xc8, 0x08, 0x75, 0x05, 0x8b, 0x44, 0xc8, 0x04, 0xc3,
  ]);
  return { file: dll.file(), places, armour, functions: functions - WISH, list: list - WISH, bits };
}

export interface EngineOptions {
  /** Its answer to "in a level?" is other code. */
  strange?: boolean;
  /** Knows the option that keeps it off servers with anti-cheat. */
  insecure?: boolean;
}

export function engine({ strange = false, insecure = true }: EngineOptions = {}) {
  const dll = new Library(0x14c);
  if (insecure) dll.string("-insecure");
  // one object of the engine: its parts lie close together
  const object = dll.words("data", ...Array<number>(100).fill(0));
  const at = { channel: object, state: object + 0x120, slot: object + 0x130, level: object + 0x150, long: object + 0x138 };
  const dedicated = dll.words("data", 0);
  const word = dll.string("dedicated");
  const none = dll.string("");
  const nothing = dll.put("text", [0xc3]);
  const slot = dll.put("text", [0xa1, { u32: at.slot }, 0x40, 0xc3]);
  const inLevel = dll.put("text", [0x33, 0xc0, 0x83, 0x3d, { u32: at.state }, strange ? 5 : 6, 0x0f, 0x94, 0xc0, 0xc3]);
  const name = (where: number) =>
    // prettier-ignore
    dll.put("text", [
      0x80, 0x3d, { u32: dedicated }, 0, 0x74, 0x06, 0xb8, { u32: word }, 0xc3,
      0x83, 0x3d, { u32: at.state }, 2, 0xb8, { u32: none }, 0xb9, { u32: where }, 0x0f, 0x4d, 0xc1, 0xc3,
    ]);
  dll.type(".?AVCEngineClient@@", [nothing, slot, nothing, inLevel, name(at.long), name(at.level), nothing]);

  const isLocal = dll.put("text", [0x33, 0xc0, 0x83, 0x39, 0x01, 0x0f, 0x94, 0xc0, 0xc3]);
  const probe = dll.put("text", [0x90], 16) + 16;
  const ask = dll.put("text", [0x81, 0xc1, { u32: 0x98 }, 0xe9, { u32: (isLocal - (probe + 11)) >>> 0 }], 16);
  if (ask !== probe) throw new Error("the made-up engine is laid out wrongly");
  const channelKind = dll.type(".?AVCNetChan@@", [nothing, nothing, nothing, nothing, nothing, nothing, ask]);
  const title = dll.string("Map '%s'");
  // prettier-ignore
  dll.put("text", [
    0x83, 0x3d, { u32: at.state }, 6, 0x0f, 0x85, { u32: 0xbc }, 0x8b, 0x0d, { u32: at.channel }, 0x8b, 0x01, 0x8b, 0x40, 0x18, 0xff, 0xd0,
    0x68, { u32: at.level }, 0x84, 0xc0, 0x74, 0x15, 0x68, { u32: title }, 0xc3,
  ]);
  const from = Object.fromEntries(Object.entries(at).map(([n, va]) => [n, va - WISH])) as typeof at;
  return { file: dll.file(), at: from, channelKind: channelKind - WISH };
}
