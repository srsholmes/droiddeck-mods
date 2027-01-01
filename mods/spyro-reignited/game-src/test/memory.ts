import { memoryFile } from "@mods/cli/testing";

/** Where the stand-in for Windows has the program (game-link/native/test/plat_fake.c). */
const BASE = 0x7ff612340000n;
const HEAP = 0x20000000000n;
const DATA_AT = 0x3400000;
const DATA_N = 0x40000;
const WORLD_AT = 0x3415f30;
const NAMES_AT = 0x3414000;

/** EInventoryType, as in fields.h. */
export const KIND = {
  blue: 2,
  red: 3,
  green: 4,
  yellow: 5,
  purple: 6,
  s2Red: 7,
  s2Green: 8,
  s2Purple: 9,
  s2Yellow: 10,
  s2Magenta: 11,
} as const;
export const ITEM = {
  prize1: 12,
  prize2: 13,
  egg: 15,
  dragon: 16,
  life: 18,
  orb: 23,
  talisman: 28,
  egg3: 29,
  flight: 35,
  skill: 36,
  bonusEgg: 50,
} as const;
export const STATE = {
  menu: 0,
  loading: 1,
  playing: 3,
  paused: 4,
  unknown: 9,
} as const;

export interface Item {
  kind: number;
  /** false: known to the save, but not collected. */
  collected?: boolean;
  params?: [text: string, value: number][];
}
export interface Entry {
  /** colour (KIND) to how many gems of it */
  gems?: Record<number, number>;
  items?: Item[];
}
export interface Scene {
  state?: number;
  /** "/LS102_StoneHill/Maps/" */
  level?: string;
  /** section (game * 3 + slot, from 0) to its levels, by path */
  saves?: Record<number, Record<string, Entry>>;
  /** globalFloatMap. The texts of its keys lie at the same places in every scene with as many of them. */
  floats?: Record<string, number>;
  sections?: number;
  size?: number;
  /** A field the game's classes do not have. */
  without?: string;
  /** No table of names in the program. */
  nameless?: boolean;
  /** No world: between two levels. */
  worldless?: boolean;
  /** The items of this level point to nowhere, as when the game moves them. */
  torn?: string;
}

/** A made-up game with Unreal 4.19's objects, laid out as game-src/fields.h says. Every map has a hole in it, as the game's do. */
export function spyro(scene: Scene): Buffer {
  const heap = Buffer.alloc(0x180000);
  let used = 0x100;
  const room = (n: number) => {
    const at = used;
    used = (used + n + 15) & ~15;
    if (used > heap.length) throw new Error("the made-up game is too large");
    return at;
  };
  const va = (at: number) => HEAP + BigInt(at);
  const point = (at: number, to: number) => void heap.writeBigUInt64LE(va(to), at);

  const reserved = room(64 * 8); // always the same, so that nothing behind it moves from scene to scene
  const keys = Object.fromEntries(Object.keys(scene.floats ?? {}).map((key, i) => [key, reserved + 64 * i]));
  const names = ["None", "ByteProperty"];
  const table = room(0x408);
  const piece = room(16384 * 8);
  point(table, piece);
  heap.writeUInt32LE(10000, table + 0x400);
  heap.writeUInt32LE(1, table + 0x404);
  const write = (i: number, text: string) => {
    const at = room(0x10 + text.length + 1);
    heap.writeUInt32LE(i * 2, at);
    heap.write(text, at + 0x10, "latin1");
    point(piece + 8 * i, at);
  };
  names.forEach((text, i) => write(i, text));
  const name = (text: string) => {
    if (!names.includes(text)) write(names.push(text) - 1, text);
    return names.indexOf(text);
  };

  const makeClass = (title: string, fields: Record<string, number>, parent?: number) => {
    const at = room(0x80);
    heap.writeUInt32LE(name(title), at + 0x18);
    if (parent !== undefined) point(at + 0x30, parent);
    let last = at + 0x38;
    for (const [field, offset] of Object.entries(fields)) {
      if (field === scene.without) continue;
      const f = room(0x80);
      heap.writeUInt32LE(name(field), f + 0x18);
      heap.writeUInt32LE(offset, f + 0x44);
      point(last, f);
      last = f + 0x28;
    }
    return at;
  };
  const object = (cls: number, size: number) => {
    const at = room(size);
    point(at + 0x10, cls);
    return at;
  };
  const text = (at: number, value: string, t = room(value.length * 2 + 2)) => {
    heap.write(value, t, "utf16le");
    point(at, t);
    heap.writeUInt32LE(value.length + 1, at + 8);
    heap.writeUInt32LE(value.length + 1, at + 12);
  };
  /** A map with a hole at its second place. Its marks lie in it up to 128 places, elsewhere beyond. */
  const map = <T>(at: number, size: number, entries: T[], fill: (place: number, entry: T) => void) => {
    if (!entries.length) return;
    const holes = entries.length > 1 ? 1 : 0;
    const n = entries.length + holes;
    const data = room(n * size);
    point(at, data);
    heap.writeUInt32LE(n, at + 8);
    heap.writeUInt32LE(n + 3, at + 12);
    const marks = n > 128 ? room(Math.ceil(n / 32) * 4) : at + 0x10;
    if (n > 128) point(at + 0x20, marks);
    entries.forEach((entry, i) => {
      const place = i && holes ? i + 1 : i;
      heap[marks + (place >> 3)]! |= 1 << (place & 7);
      fill(data + place * size, entry);
    });
    if (holes) heap.fill(0xee, data + size, data + 2 * size); // what was there before
  };
  const list = (at: number, n: number, size: number) => {
    const data = room(Math.max(1, n * size));
    point(at, data);
    heap.writeUInt32LE(n, at + 8);
    heap.writeUInt32LE(n, at + 12);
    return data;
  };
  const number = (at: number, value: number) => void heap.writeFloatLE(value, at);

  const base = makeClass("GameStateBase", { AuthorityGameMode: 0x388 });
  const world = object(makeClass("World", { PersistentLevel: 0x30, GameState: 0xf8 }), 0x200);
  const state = object(
    makeClass(
      "FalconGameState",
      {
        theCurrentGameState: 0x418,
        "current level": 0x4c8,
        FalconGameSaveComponent: 0x3f0,
      },
      base,
    ),
    0x600,
  );
  const saver = object(makeClass("FalconGameSaveComponent", { _falconSaveGame: 0x1b8 }), 0x200);
  const save = object(
    makeClass("FalconSaveGame", {
      saveDataMapArray: 0x78,
      globalFloatMap: 0x400,
    }),
    0x500,
  );
  point(world + 0xf8, state);
  heap[state + 0x418] = scene.state ?? STATE.playing;
  heap.writeUInt32LE(scene.level ? name(scene.level) : 0, state + 0x4c8);
  point(state + 0x3f0, saver);
  point(saver + 0x1b8, save);

  map(save + 0x400, 0x20, Object.entries(scene.floats ?? {}), (at, [key, value]) => {
    text(at, key, keys[key]);
    number(at + 0x10, value);
  });
  const sections = list(save + 0x78, scene.sections ?? 9, 0x50);
  for (const [section, levels] of Object.entries(scene.saves ?? {}))
    map(sections + 0x50 * Number(section), 0x108, Object.entries(levels), (at, [path, { gems = {}, items = [] }]) => {
      text(at, path);
      map(at + 0x60, 0x20, Object.entries(gems), (gem, [colour, n]) => {
        heap[gem] = Number(colour);
        heap.writeUInt32LE(n, gem + 0x10);
      });
      map(at + 0x10, 0x28, items, (thing, item) => {
        const one = list(thing + 0x10, 1, 0x18);
        if (scene.torn === path) heap.writeBigUInt64LE(0x1234567890n * 8n, thing + 0x10);
        heap[one] = item.kind;
        heap[one + 1] = item.collected === false ? 0 : 1;
        const params = list(one + 8, item.params?.length ?? 0, 0x18);
        item.params?.forEach(([key, value], i) => (text(params + 0x18 * i, key), number(params + 0x18 * i + 0x10, value)));
      });
    });

  const header = Buffer.alloc(0x1000);
  header.write("MZ");
  header.writeUInt32LE(0x80, 0x3c);
  header.writeUInt32LE(0x4550, 0x80);
  header.writeUInt16LE(1, 0x86);
  header.writeUInt32LE(0x1234abcd, 0x88);
  header.writeUInt16LE(0xf0, 0x94);
  header.writeUInt32LE(scene.size ?? 0x3a38000, 0xd0);
  const section = 0x80 + 24 + 0xf0;
  header.writeUInt32LE(DATA_N, section + 8);
  header.writeUInt32LE(DATA_AT, section + 12);
  header.writeUInt32LE(0xc0000040, section + 36);
  const data = Buffer.alloc(DATA_N);
  if (!scene.worldless) data.writeBigUInt64LE(va(world), WORLD_AT - DATA_AT);
  data.writeBigUInt64LE(va(piece), 0x10000); // a pointer that is not the table
  if (!scene.nameless) data.writeBigUInt64LE(va(table), NAMES_AT - DATA_AT);
  return memoryFile([
    [BASE, header],
    [BASE + BigInt(DATA_AT), data],
    [HEAP, heap],
  ]);
}
