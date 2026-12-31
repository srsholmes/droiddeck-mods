/** A made-up BioShock 2 in memory: classes with their lists of fields, names and objects as game-src/addr.h says. No data from the game. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { memoryFile } from "@mods/cli/testing";

const EXE = 0x00400000; // where plat_fake.c says the game is
const header = readFileSync(join(import.meta.dirname, "../addr.h"), "utf8");
const define = (name: string) => Number(new RegExp(`#define ${name} (0x[0-9A-Fa-f]+|\\d+)`).exec(header)![1]);
export const GAME = { stamp: define("EXE_STAMP"), size: define("EXE_SIZE") };

const ids = /enum \{ (ACTOR[^}]+), NCLASSES \}/.exec(header)![1]!.split(", ");
const names = [.../#define CLASS_NAMES \{([\s\S]*?)\}/.exec(header)![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]!);
const FIELDS = [...header.matchAll(/F\((\w+), (\w+), "(\w+)", (0x[0-9A-F]+)\)/g)].map(([, cls, id, name, at]) => ({
  cls: names[ids.indexOf(cls!)]!,
  id: id!,
  name: name!,
  at: Number(at),
}));
const at = (id: string) => FIELDS.find((f) => f.id === id)!.at;
/** Which class each comes from, where that matters. */
const PARENTS: Record<string, string> = {
  LevelInfo: "Actor",
  Controller: "Actor",
  PlayerController: "Controller",
  Pawn: "Actor",
  ShockPawn: "Pawn",
  ShockPlayer: "ShockPawn",
  Hands: "Actor",
  Weapon: "Actor",
  PlayerWeapon: "Weapon",
  MedHypoBase: "Item",
  MedHypo: "MedHypoBase",
  BioAmmoHypoBase: "Item",
  BioAmmoHypo: "BioAmmoHypoBase",
  Plasmid: "Item",
};

export interface Quest {
  name: string;
  text?: string;
  hidden?: boolean;
  done?: boolean;
  current?: boolean;
  replaced?: boolean;
  count?: [number, number];
  hints?: string[];
  /** Which of the hints the game has given. */
  hint?: number;
  parts?: Quest[];
  /** Its own parent is in its parts. */
  loops?: boolean;
}
export interface World {
  /** false: the menu or a loading screen. A text: another class than the player's. */
  player?: boolean | string;
  playerAt?: number;
  health?: number;
  eve?: number;
  dollars?: number;
  adam?: number;
  level?: string;
  title?: string;
  /** Seconds the level runs. */
  time?: number;
  room?: string;
  rooms?: { id: string; floor?: number; visited?: number }[];
  quests?: Quest[];
  weapons?: {
    id: string;
    name: string;
    slot: number;
    loaded?: number;
    ammo?: string[];
    /** In an attack that takes none of its ammunition. */ busy?: boolean;
    on?: number;
    held?: boolean;
    upgrades?: { name: string; texts: string[]; points: number }[];
  }[];
  /** The bag: name of the class and how many. */
  bag?: [string, number][];
  /** Names and texts of the things in the bag, by class. */
  items?: Record<string, { name: string; text?: string }>;
  plasmidSlots?: number;
  tonicSlots?: number;
  genes?: {
    id: string;
    name?: string;
    text?: string;
    effect?: string;
    track?: number;
    worn?: boolean;
    /** Its class is not loaded. */ unknown?: boolean;
    /** What its class comes from, when it is no plasmid. */ is?: string;
  }[];
  /** The plasmids can't be read. */
  torn?: boolean;
  /** A field that is elsewhere: "ShockPlayer.ADAM". */
  moved?: string;
  /** The player's keepers of things are not there yet. */
  bare?: boolean;
  /** The bag points at nothing that can be read. */
  bagGone?: boolean;
  /** The pointer to the player shows at nothing that can be read. */
  dangling?: boolean;
  /** The game has numbered its names anew, as it may at a load. */
  otherNames?: boolean;
  stamp?: number;
  size?: number;
}

/** The numbers of names stay as they are while a level runs; after a load they may be others. */
const sameNames: string[] = ["None"];
let loads = 0;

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
  const [, table] = alloc(12, EXE + define("NAMES_AT"));
  const [, engineAt] = alloc(4, EXE + define("ENGINE_AT"));
  const [, chains] = alloc(4 * define("HASH_N"), EXE + define("HASH_AT"));
  /** As the engine does with every object: at the front of the chain its name belongs to. */
  const chain = (address: number, o: Buffer) => {
    const slot = 4 * (((o.readUInt32LE(define("OBJ_NAME")) ^ o.readUInt32LE(define("OBJ_NAME") + 4)) >>> 0) % define("HASH_N"));
    o.writeUInt32LE(chains.readUInt32LE(slot), define("OBJ_CHAIN"));
    chains.writeUInt32LE(address, slot);
  };

  const nameList = w.otherNames ? ["None", ...Array.from({ length: ++loads * 7 }, () => "Filler")] : sameNames;
  /** A name with a number behind it is kept as the engine does: the word, and the number and one more. */
  const putName = (into: Buffer, offset: number, s: string) => {
    const [, word, number] = /^(.*?[A-Za-z_-])([1-9]\d*)?$/.exec(s)!;
    const index = nameList.includes(word!) ? nameList.indexOf(word!) : nameList.push(word!) - 1;
    into.writeUInt32LE(index, offset);
    into.writeUInt32LE(number ? Number(number) + 1 : 0, offset + 4);
  };
  const classes = new Map<string, { at: number; bytes: Buffer; defaults: Buffer }>();
  const classOf = (name: string): number => {
    const known = classes.get(name);
    if (known) return known.at;
    const [address, c] = alloc(0x550);
    const [values, defaults] = alloc(0x100);
    classes.set(name, { at: address, bytes: c, defaults });
    putName(c, define("OBJ_NAME"), name);
    c.writeUInt32LE(name === "Class" ? address : classOf("Class"), define("OBJ_CLASS"));
    c.writeUInt32LE(name === "Object" ? 0 : classOf(PARENTS[name] ?? "Object"), define("CLASS_SUPER"));
    c.writeUInt32LE(values, define("CLASS_DEFAULTS"));
    c.writeUInt32LE(defaults.length, define("CLASS_DEFAULTS") + 4);
    let slot: [Buffer, number] = [c, define("CLASS_FIELDS")];
    const link = (size: number, id: string, offset?: number) => {
      const [p, f] = alloc(size);
      putName(f, define("OBJ_NAME"), id);
      if (offset !== undefined) f.writeUInt32LE(offset, define("PROP_OFFSET"));
      slot[0].writeUInt32LE(p, slot[1]);
      slot = [f, define("FIELD_NEXT")];
    };
    link(0x50, "A_CONSTANT"); // shorter than a field
    link(0x80, "Decoy", 0x5dc);
    for (const f of FIELDS.filter((x) => x.cls === name)) link(0x80, f.name.toUpperCase(), f.at + (w.moved === `${name}.${f.name}` ? 4 : 0));
    return address;
  };
  const object = (cls: string, size: number, where?: number): [number, Buffer] => {
    const made = alloc(size, where);
    made[1].writeUInt32LE(classOf(cls), define("OBJ_CLASS"));
    return made;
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
  /** A kind of thing: its texts are the values its class starts with. */
  const kind = (id: string) => {
    PARENTS[id] ??= "Item";
    const fresh = !classes.has(id);
    const address = classOf(id);
    if (fresh) {
      text(classes.get(id)!.defaults, at("ITEM_NAME"), w.items?.[id]?.name);
      text(classes.get(id)!.defaults, at("ITEM_TEXT"), w.items?.[id]?.text);
    }
    return address;
  };

  const [enginePlace, engine] = alloc(0x60);
  const [clientPlace, client] = alloc(0x60);
  const [windowPlace, window] = alloc(0x60);
  const [controlPlace, control] = object("PlayerController", 0x480);
  engineAt.writeUInt32LE(enginePlace);
  engine.writeUInt32LE(clientPlace, define("ENGINE_CLIENT"));
  list(client, define("CLIENT_WINDOWS"), 4, 1, (row) => row.writeUInt32LE(windowPlace));
  window.writeUInt32LE(controlPlace, define("WINDOW_CONTROLLER"));

  if (w.dangling) control.writeUInt32LE(0x73000000, at("CONTROL_PAWN"));
  else if (w.player !== false) {
    const [pawnAt, me] = object(typeof w.player === "string" ? w.player : "ShockPlayer", 0x1374, w.playerAt ?? 0x18000000);
    control.writeUInt32LE(pawnAt, at("CONTROL_PAWN"));
    me.writeFloatLE(w.health ?? 100, at("HEALTH"));
    me.writeFloatLE(100, at("HEALTH_MAX"));
    me.writeFloatLE(w.eve ?? 50, at("EVE"));
    me.writeFloatLE(100, at("EVE_MAX"));
    me.writeInt32LE(w.dollars ?? 0, at("DOLLARS"));
    me.writeInt32LE(w.adam ?? 0, at("ADAM"));

    const [fileAt, file] = object("Package", 0x40);
    putName(file, define("OBJ_NAME"), w.level ?? "Harbour");
    const [worldAt, world] = object("LevelInfo", 0x880, 0x19000000);
    world.writeUInt32LE(fileAt, define("OBJ_OUTER"));
    world.writeFloatLE(w.time ?? 60, at("LEVEL_TIME"));
    text(world, at("LEVEL_TITLE"), w.title);
    me.writeUInt32LE(worldAt, at("LEVEL"));
    if (w.room) putName(me, at("ROOM"), w.room);
    list(world, at("LEVEL_ROOMS"), define("ROOM_N"), w.rooms?.length ?? 0, (row, i) => {
      const r = w.rooms![i]!;
      putName(row, 0, r.id);
      row.writeUInt32LE(1, 0x10); // the game calls nearly all of them shown, so that must not count
      row.writeInt32LE(r.floor ?? 0, define("ROOM_FLOOR"));
      row.writeFloatLE(r.visited ?? 0, define("ROOM_VISITED"));
    });

    if (!w.bare) {
      const [questsAt, quests] = object("QuestManager", 0x94);
      me.writeUInt32LE(questsAt, at("QUESTS_OF"));
      const quest = (q: Quest, parent = 0): number => {
        const [p, o] = object("Quest", 0x134);
        text(o, at("QUEST_NAME"), q.name);
        text(o, at("QUEST_TEXT"), q.text);
        o.writeInt32LE(q.count?.[0] ?? 0, at("QUEST_N"));
        o.writeInt32LE(q.count?.[1] ?? 1, at("QUEST_OF"));
        o.writeUInt32LE(q.done ? 3 : 1, at("QUEST_DONE"));
        o.writeUInt32LE(q.hidden ? 1 : 2, at("QUEST_HIDDEN"));
        if (q.replaced) o.writeUInt32LE(p, at("QUEST_REPLACED"));
        if (q.current) quests.writeUInt32LE(p, at("QUEST_NOW"));
        list(o, at("QUEST_HINTS"), define("HINT_N"), q.hints?.length ?? 0, (row, i) => {
          putName(row, 0, `Hint${i + 1}`);
          text(row, 8, q.hints![i]);
        });
        if (q.hint !== undefined) putName(o, at("QUEST_HINT"), `Hint${q.hint + 1}`);
        const parts = (q.parts ?? []).map((c) => quest(c, p));
        if (q.loops) parts.push(parent || p);
        list(o, at("QUEST_PARTS"), 4, parts.length, (row, i) => row.writeUInt32LE(parts[i]!));
        return p;
      };
      const all = (w.quests ?? []).map((q) => quest(q));
      list(quests, at("QUEST_LIST"), 4, all.length, (row, i) => row.writeUInt32LE(all[i]!));

      const [stockAt, stock] = object("InventoryManager", 0x84);
      const [bagAt, bag] = object("Inventory", 0x22c);
      me.writeUInt32LE(stockAt, at("STOCK_OF"));
      stock.writeUInt32LE(w.bagGone ? 0x70000000 : bagAt, at("STOCK_BAG"));
      (w.bag ?? []).forEach(([id, n], i) => {
        const [p, stack] = object("ItemStack", 0x58);
        stack.writeUInt32LE(kind(id), at("STACK_CLASS"));
        stack.writeInt32LE(n, at("STACK_N"));
        bag.writeUInt32LE(p, at("BAG_SLOTS") + 4 * (i * 2)); // with gaps
      });

      const [genesAt, genes] = object("PlasmidManager", 0xe8);
      me.writeUInt32LE(w.torn ? 0x70000000 : genesAt, at("PLASMIDS_OF"));
      const own = w.genes ?? [];
      list(genes, at("OWNED"), 8, own.length, (row, i) => putName(row, 0, own[i]!.id));
      [0, w.plasmidSlots ?? 1, w.tonicSlots ?? 1, 0].forEach((open, k) => {
        const [p, track] = object("PlasmidTrack", 0x58);
        genes.writeUInt32LE(p, at("TRACKS") + 4 * k);
        track.writeInt32LE(open, at("TRACK_OPEN"));
        const worn = own.filter((g) => g.worn && (g.track ?? 1) === k);
        list(track, at("TRACK_WORN"), 8, worn.length + (k ? 1 : 0), (row, i) => worn[i] && putName(row, 0, worn[i].id));
      });
      for (const g of own) {
        if (!g.unknown) {
          PARENTS[g.id] ??= g.is ?? "Plasmid";
          const address = classOf(g.id);
          const { bytes, defaults } = classes.get(g.id)!;
          text(defaults, at("ITEM_NAME"), g.name);
          text(defaults, at("ITEM_TEXT"), g.text);
          text(defaults, at("PLASMID_EFFECT"), g.effect);
          defaults[at("PLASMID_TRACK")] = g.track ?? 1;
          chain(address, bytes);
        }
        const [p, film] = object("Movie", 0x60); // the game has other things under the same name
        putName(film, define("OBJ_NAME"), g.id);
        chain(p, film);
      }
    }

    const [handsAt, hands] = object("Hands", 0x6fc);
    me.writeUInt32LE(handsAt, at("HANDS_OF"));
    const weapons = w.weapons ?? [];
    const [other] = object("Actor", 0x478); // what a plasmid uses
    list(me, at("HOLDABLES"), 4, weapons.length + 1, (row, i) => {
      const g = weapons[i - 1];
      if (!g) return void row.writeUInt32LE(other);
      PARENTS[g.id] ??= "PlayerWeapon";
      const [p, o] = object(g.id, 0xba4);
      row.writeUInt32LE(p);
      if (g.held) hands.writeUInt32LE(p, at("HELD"));
      text(o, at("WEAPON_NAME"), g.name);
      o.writeInt32LE(g.slot, at("WEAPON_SLOT"));
      o.writeUInt32LE(g.ammo && !g.busy ? 1 : 0, at("WEAPON_NEEDS"));
      o.writeInt32LE(g.loaded ?? 0, at("WEAPON_LOADED"));
      list(o, at("WEAPON_KINDS"), 4, g.ammo?.length ?? 0, (cell, k) => cell.writeUInt32LE(kind(g.ammo![k]!)));
      if (g.ammo) o.writeUInt32LE(kind(g.busy ? "No_Ammo" : g.ammo[g.on ?? 0]!), at("WEAPON_KIND"));
      list(o, at("WEAPON_STATS"), 4, g.upgrades?.length ?? 0, (cell, k) => {
        const u = g.upgrades![k]!;
        const [q, stat] = object("UpgradeableWeaponStat", 0x74);
        cell.writeUInt32LE(q);
        text(stat, at("STAT_NAME"), u.name);
        list(stat, at("STAT_TEXTS"), 12, u.texts.length, (line, j) => text(line, 0, u.texts[j]));
        stat.writeInt32LE(u.points, at("STAT_POINTS"));
      });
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
