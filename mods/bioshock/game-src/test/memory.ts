/** A made-up BioShock in memory: classes with their lists of fields, names and things as game-src/fields.h says. No data from the game. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { memoryFile } from "@mods/cli/testing";

const EXE = 0x00400000; // where plat_fake.c says the game is
export const GAME = { stamp: 0x6b1c5b22, size: 0x01b94000 };

const header = readFileSync(join(import.meta.dirname, "../fields.h"), "utf8");
const ids = /enum \{ (CONTROL[^}]+), NCLASSES \}/.exec(header)![1]!.split(", ");
const names = [.../#define CLASS_NAMES \{([\s\S]*?)\}/.exec(header)![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]!);
const KINDS: Record<string, [name: string, size: number]> = {
  INT: ["IntProperty", 4],
  FLOAT: ["FloatProperty", 4],
  BYTE: ["ByteProperty", 1],
  BIT: ["BoolProperty", 4],
  NAME: ["NameProperty", 8],
  TEXT: ["StrProperty", 12],
  OBJECT: ["ObjectProperty", 4],
  CLASS: ["ClassProperty", 4],
  STRUCT: ["StructProperty", 0x14],
  LIST: ["ArrayProperty", 12],
};
const MANY: Record<string, number> = { SLOTS: 120, TRACKS: 5, TRACK_WORN: 6 };
const PARENTS: Record<string, string> = {
  PlayerController: "Controller",
  Pawn: "Actor",
  ShockPawn: "Pawn",
  ShockPlayer: "ShockPawn",
  ZoneInfo: "Actor",
  LevelInfo: "ZoneInfo",
  Weapon: "Actor",
  Ammunition: "Item",
  Plasmid: "Item",
  QuestLog: "Item",
};

/** Every field has a place of its own, after those of the class it comes from, that the helper has to find. */
const ends = new Map<string, number>();
const FIELDS = [...header.matchAll(/F\((\w+), (\w+), "(\w+)", (\w+), (\w+)\)/g)].map(([, short, id, name, kind, row]) => {
  const cls = names[ids.indexOf(short!)]!;
  const start = (c: string | undefined): number => (c ? (ends.get(c) ?? start(PARENTS[c])) : 0x44);
  const at = start(cls);
  ends.set(cls, at + (MANY[id!] ?? 1) * Math.ceil(KINDS[kind!]![1] / 4) * 4 + 4);
  return { cls, id: id!, name: name!, kind: kind!, row: Number(row), at };
});
const SIZE = Math.max(...ends.values()) + 0x40;
const at = (id: string) => {
  const f = FIELDS.find((x) => x.id === id);
  if (!f) throw new Error(id);
  return f.at;
};
export interface Goal {
  name: string;
  text?: string;
  id?: string;
  levels?: string[];
  room?: string;
  of?: number;
  done?: number;
  over?: boolean;
  hidden?: boolean;
  active?: boolean;
  hints?: [id: string, text: string][];
  hint?: string;
  parts?: Goal[];
}
interface Gene {
  id: string;
  name: string;
  text?: string;
  effect?: string;
  track: number;
  before?: string;
}
export interface World {
  /** false: nobody is played. A text: what is played instead. */
  player?: boolean | string;
  playerAt?: number;
  /** Which part of the way to the player is missing. */
  missing?: "engine" | "client" | "views" | "controller";
  health?: number;
  maxHealth?: number;
  eve?: number;
  maxEve?: number;
  dollars?: number;
  adam?: number;
  bag?: Record<string, number>;
  map?: string;
  title?: string;
  /** The rooms of the level; time 0: never been there. */
  rooms?: { id: string; area?: string; time: number }[];
  areas?: Record<string, string>;
  room?: string;
  goals?: Goal[];
  weapons?: { id: string; name: string; rounds?: number; ammo?: string[]; in?: string; held?: boolean }[];
  /** Kinds of ammunition by name. */
  ammo?: Record<string, string>;
  slots?: [number, number, number, number];
  genes?: Gene[];
  owned?: string[];
  worn?: string[][];
  /** Plasmids whose class the game has not loaded. */
  unloaded?: string[];
  /** How long the level has been played, in seconds. */
  time?: number;
  /** Classes that are made in this order before all others: another order puts them at each other's place. */
  first?: string[];
  diaries?: { id: string; name: string; text: string[]; kind?: string; who?: string; face?: string; place?: string; date?: string }[];
  /** A field that is missing, "Quest.Hidden", or is another kind of thing. */
  gone?: string;
  other?: string;
  /** Memory that can't be read: "bag", "goals", or the last thing in the bag. */
  torn?: "bag" | "goals" | "last thing";
  stamp?: number;
  size?: number;
}

export function memory(w: World): Buffer {
  const pieces = new Map<number, Buffer>();
  let next = 0x20000000;
  const alloc = (size: number, where = next): [number, Buffer] => {
    if (where === next) next += (size + 0x1f) & ~0xf;
    const bytes = Buffer.alloc(size);
    pieces.set(where, bytes);
    return [where, bytes];
  };
  const [, mz] = alloc(0x400, EXE);
  mz.write("MZ");
  mz.writeUInt32LE(0x80, 0x3c);
  mz.writeUInt32LE(0x4550, 0x80);
  mz.writeUInt32LE(w.stamp ?? GAME.stamp, 0x88);
  mz.writeUInt32LE(w.size ?? GAME.size, 0xd0);
  const [, engineAt] = alloc(4, EXE + 0x1885de4);
  const [, table] = alloc(12, EXE + 0x1897f14);

  const [, chains] = alloc(4 * 4096, EXE + 0x1879880);
  /** As the engine does with every object: at the front of the chain its name belongs to. */
  const chain = (address: number, o: Buffer) => {
    const slot = 4 * (((o.readUInt32LE(0x28) ^ o.readUInt32LE(0x2c)) >>> 0) % 4096);
    o.writeUInt32LE(chains.readUInt32LE(slot), 0xc);
    chains.writeUInt32LE(address, slot);
  };

  const nameList: string[] = ["None"];
  const nameOf = (s: string) => {
    const i = nameList.findIndex((n) => n.toLowerCase() === s.toLowerCase());
    return i >= 0 ? i : nameList.push(s) - 1;
  };
  const classes = new Map<string, number>();
  const parents: Record<string, string> = { ...PARENTS };
  const classOf = (name: string): number => {
    if (classes.has(name)) return classes.get(name)!;
    const [address, c] = alloc(0x560);
    classes.set(name, address);
    c.writeUInt32LE(nameOf(name), 0x28);
    if (name !== "Class") c.writeUInt32LE(classOf("Class"), 0x30);
    c.writeUInt32LE(name === "Object" ? 0 : classOf(parents[name] ?? "Object"), 0x40);
    if (!FIELDS.some((f) => f.cls === name)) return address;
    let slot: [Buffer, number] = [c, 0x5c];
    const link = (id: string, kind: string, offset?: number, row = 0) => {
      const [p, f] = alloc(offset === undefined ? 0x60 : 0xa0);
      f.writeUInt32LE(nameOf(id), 0x28);
      f.writeUInt32LE(classOf(KINDS[kind]?.[0] ?? kind), 0x30);
      if (offset !== undefined) {
        f.writeUInt32LE(KINDS[kind]![1], 0x50);
        f.writeUInt32LE(offset, 0x74);
        if (kind === "BIT") f.writeUInt32LE(0x10, 0x9c);
        if (kind === "LIST") {
          const [q, inner] = alloc(0xa0);
          inner.writeUInt32LE(row, 0x50);
          f.writeUInt32LE(q, 0x9c);
        }
      }
      slot[0].writeUInt32LE(p, slot[1]);
      slot = [f, 0x44];
    };
    link("A_CONSTANT", "Const"); // shorter than a field
    link("Decoy", "INT", 0x40);
    for (const f of FIELDS.filter((x) => x.cls === name)) {
      const id = `${name}.${f.name}`;
      if (w.gone !== id) link(f.name, w.other === id ? "FLOAT" : f.kind, f.at, f.row);
    }
    return address;
  };
  const object = (cls: string, where?: number): [number, Buffer] => {
    const made = alloc(SIZE, where);
    made[1].writeUInt32LE(classOf(cls), 0x30);
    return made;
  };
  /** A class of its own, with what its things start with. */
  const kindOf = (id: string, parent: string, fill: (values: Buffer) => void): number => {
    if (classes.has(id)) return classes.get(id)!;
    parents[id] = parent;
    const p = classOf(id);
    const [q, values] = object(id);
    pieces.get(p)!.writeUInt32LE(q, 0x54c);
    fill(values);
    return p;
  };
  const list = (into: Buffer, offset: number, size: number, count: number, fill: (row: Buffer, i: number) => void) => {
    if (!count) return;
    const [p, bytes] = alloc(size * count);
    for (let i = 0; i < count; i++) fill(bytes.subarray(i * size, (i + 1) * size), i);
    into.writeUInt32LE(p, offset);
    into.writeInt32LE(count, offset + 4);
    into.writeInt32LE(count + 2, offset + 8);
  };
  const text = (into: Buffer, offset: number, s = "") => {
    if (!s) return;
    const letters = Buffer.from(`${s}\0`, "utf16le");
    list(into, offset, letters.length, 1, (row) => letters.copy(row));
    into.writeInt32LE(letters.length / 2, offset + 4);
    into.writeInt32LE(letters.length / 2, offset + 8);
  };
  const item = (id: string, name: string, parent = "Ammunition") => kindOf(id, parent, (v) => text(v, at("ITEM_NAME"), name));

  for (const name of w.first ?? []) {
    if (w.weapons?.some((g) => g.id === name)) parents[name] = "Weapon";
    classOf(name);
  }

  if (w.missing !== "engine") {
    const [engine, e] = object("GameEngine");
    engineAt.writeUInt32LE(engine);
    if (w.missing !== "client") {
      const [client, c] = object("WindowsClient");
      e.writeUInt32LE(client, 0x4c);
      if (w.missing !== "views") {
        const [view, v] = object("WindowsViewport");
        list(c, 0x44, 4, 1, (row) => row.writeUInt32LE(view));
        if (w.missing !== "controller") {
          const [control, k] = object("PlayerController");
          v.writeUInt32LE(control, 0x48);
          if (w.player !== false) k.writeUInt32LE(w.playerAt ?? 0x18000000, at("CONTROL_PAWN"));
        }
      }
    }
  }

  if (w.player !== false) {
    const [, pawn] = object(typeof w.player === "string" ? w.player : "ShockPlayer", w.playerAt ?? 0x18000000);
    const floats = { HEALTH: w.health ?? 100, HEALTH_MAX: w.maxHealth ?? 100, EVE: w.eve ?? 0, EVE_MAX: w.maxEve ?? 100 };
    for (const [id, v] of Object.entries(floats)) pawn.writeFloatLE(v, at(id));
    pawn.writeInt32LE(w.dollars ?? 0, at("DOLLARS"));
    pawn.writeInt32LE(w.adam ?? 0, at("ADAM"));

    // the level, in its file
    const [file, pack] = object("Package");
    pack.writeUInt32LE(nameOf(w.map ?? "9-Mill"), 0x28);
    const [level, info] = object("LevelInfo");
    info.writeUInt32LE(nameOf("LevelInfo"), 0x28);
    info.writeUInt32LE(file, 0x1c);
    info.writeFloatLE(w.time ?? 60, at("LEVEL_TIME"));
    pawn.writeUInt32LE(level, at("LEVEL"));
    text(info, at("LEVEL_NAME"), w.title ?? "The Old Mill");
    list(info, at("ROOMS"), 0x18, w.rooms?.length ?? 0, (row, i) => {
      const r = w.rooms![i]!;
      row.writeUInt32LE(nameOf(r.id));
      row.writeUInt32LE(nameOf(r.area ?? "None"), 8);
      row.writeUInt32LE(1, 0x10);
      row.writeFloatLE(r.time, 0x14);
    });
    list(info, at("AREAS"), 0x14, Object.keys(w.areas ?? {}).length, (row, i) => {
      const [id, says] = Object.entries(w.areas!)[i]!;
      row.writeUInt32LE(nameOf(id));
      text(row, 8, says);
    });
    const [zone, z] = object("ZoneInfo");
    pawn.writeUInt32LE(zone, at("REGION"));
    z.writeUInt32LE(nameOf(w.room ?? "None"), at("ZONE_ROOM"));

    const [quests, q] = object("QuestManager");
    pawn.writeUInt32LE(w.torn === "goals" ? 0x70000000 : quests, at("GOALS"));
    const quest = (g: Goal): number => {
      const [p, o] = object("Quest");
      if (g.active) q.writeUInt32LE(p, at("QUESTS_ACTIVE"));
      text(o, at("QUEST_NAME"), g.name);
      text(o, at("QUEST_TEXT"), g.text);
      o.writeUInt32LE(nameOf(g.room ?? "None"), at("QUEST_ROOM"));
      o.writeInt32LE(g.of ?? 0, at("QUEST_OF"));
      o.writeInt32LE(g.done ?? 0, at("QUEST_DONE"));
      // other switches of the same word are on
      o.writeUInt32LE(g.over ? 0xff : 0xef, at("QUEST_OVER"));
      o.writeUInt32LE(g.hidden ? 0xff : 0xef, at("QUEST_HIDDEN"));
      const levels = g.levels ?? [w.map ?? "9-MILL"];
      list(o, at("QUEST_LEVELS"), 8, levels.length, (row, i) => row.writeUInt32LE(nameOf(levels[i]!)));
      list(o, at("QUEST_HINTS"), 0x14, g.hints?.length ?? 0, (row, i) => {
        row.writeUInt32LE(nameOf(g.hints![i]![0]));
        text(row, 8, g.hints![i]![1]);
      });
      o.writeUInt32LE(nameOf(g.hint ?? "None"), at("QUEST_HINT"));
      list(o, at("QUEST_PARTS"), 4, g.parts?.length ?? 0, (row, i) => row.writeUInt32LE(quest(g.parts![i]!)));
      return p;
    };
    list(q, at("QUESTS_TOP"), 4, w.goals?.length ?? 0, (row, i) => row.writeUInt32LE(quest(w.goals![i]!)));

    const ammoOf = (id: string) => item(id, w.ammo?.[id] ?? "");
    const [bags, m] = object("InventoryManager");
    const [bagAt, bag] = w.torn === "bag" ? [0x70000000, Buffer.alloc(SIZE)] : object("Inventory");
    pawn.writeUInt32LE(bags, at("BAGS"));
    m.writeUInt32LE(bagAt, at("BAG"));
    Object.entries(w.bag ?? {}).forEach(([id, n], i) => {
      const [p, s] = object("ItemStack");
      const torn = w.torn === "last thing" && i === Object.keys(w.bag!).length - 1;
      bag.writeUInt32LE(torn ? 0x70000000 : p, at("SLOTS") + 4 * (i * 2 + 1)); // there may be gaps
      s.writeUInt32LE(w.ammo?.[id] !== undefined ? ammoOf(id) : item(id, id, "Item"), at("STACK_OF"));
      s.writeInt32LE(n, at("STACK_COUNT"));
    });

    list(pawn, at("HOLDABLES"), 4, (w.weapons?.length ?? 0) + 1, (row, i) => {
      const g = w.weapons?.[i];
      if (!g) return row.writeUInt32LE(object("Ability")[0]); // a plasmid's hand is held too
      parents[g.id] = "Weapon";
      const [p, o] = object(g.id);
      row.writeUInt32LE(p);
      if (g.held) pawn.writeUInt32LE(p, at("HELD"));
      text(o, at("WEAPON_NAME"), g.name);
      o.writeUInt32LE(g.ammo ? 0x10 : 0, at("WEAPON_USES"));
      o.writeInt32LE(g.rounds ?? 0, at("WEAPON_ROUNDS"));
      if (g.in) o.writeUInt32LE(ammoOf(g.in), at("WEAPON_IN"));
      list(o, at("WEAPON_AMMO"), 4, g.ammo?.length ?? 0, (cell, k) => cell.writeUInt32LE(ammoOf(g.ammo![k]!)));
    });

    const [genesAt, man] = object("PlasmidManager");
    pawn.writeUInt32LE(genesAt, at("GENES"));
    const geneClass = (g: Gene): number =>
      kindOf(g.id, "Plasmid", (v) => {
        text(v, at("ITEM_NAME"), g.name);
        text(v, at("ITEM_TEXT"), g.text);
        text(v, at("GENE_EFFECT"), g.effect);
        v[at("GENE_TRACK")] = g.track;
        if (g.before) v.writeUInt32LE(geneClass(w.genes!.find((x) => x.id === g.before)!), at("GENE_BEFORE"));
      });
    for (const g of w.genes ?? []) {
      const cls = geneClass(g);
      if (!w.unloaded?.includes(g.id)) chain(cls, pieces.get(cls)!);
      const [p, film] = object("Movie"); // the game has other things under the same name
      film.writeUInt32LE(nameOf(g.id), 0x28);
      chain(p, film);
    }
    list(man, at("OWNED"), 8, w.owned?.length ?? 0, (row, i) => row.writeUInt32LE(nameOf(w.owned![i]!)));
    for (let k = 1; k < 5; k++) {
      const [p, o] = object("PlasmidTrack");
      man.writeUInt32LE(p, at("TRACKS") + 4 * k);
      o.writeInt32LE(w.slots?.[k - 1] ?? 0, at("TRACK_SLOTS"));
      (w.worn?.[k - 1] ?? []).forEach((id, i) => o.writeUInt32LE(nameOf(id || "None"), at("TRACK_WORN") + 8 * i));
    }

    list(pawn, at("JOURNAL"), 8, w.diaries?.length ?? 0, (row, i) => {
      const d = w.diaries![i]!;
      row.writeUInt32LE(
        kindOf(d.id, "QuestLog", (v) => {
          text(v, at("ITEM_NAME"), d.name);
          list(v, at("LOG_TEXT"), 12, d.text.length, (cell, k) => text(cell, 0, d.text[k]));
          v.writeUInt32LE(nameOf(d.kind ?? "Log"), at("LOG_KIND"));
          v.writeUInt32LE(nameOf(d.face ?? "None"), at("LOG_FACE"));
          text(v, at("LOG_WHO"), d.who);
          text(v, at("LOG_PLACE"), d.place);
          text(v, at("LOG_DATE"), d.date);
        }),
      );
    });
  }

  const entries = nameList.map((s) => {
    const [p, e] = alloc(0x90);
    e.write(s, 0x10, "utf16le");
    return p;
  });
  list(table, 0, 4, entries.length, (row, i) => row.writeUInt32LE(entries[i]!));
  return memoryFile(pieces);
}
