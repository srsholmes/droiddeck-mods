/** A made-up Dishonored in memory: classes with their lists of fields, names and objects as game-src/addr.h says. No data from the game. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { memoryFile } from "@mods/cli/testing";

const EXE = 0x00400000; // where plat_fake.c says the game is
export const GAME = { stamp: 0x620eae07, size: 0x01207000 };

const header = readFileSync(join(import.meta.dirname, "../addr.h"), "utf8");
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
  Pawn: "Actor",
  DishonoredPawn: "Pawn",
  DishonoredPlayerPawn: "DishonoredPawn",
  DisDLC06PlayerPawn: "DishonoredPlayerPawn",
  LevelStreamingPersistent: "LevelStreaming",
  DishonoredTask_Custom: "DishonoredTask_Base",
  DishonoredActivePowerComponent_Blink: "DishonoredActivePowerComponent",
};

interface Task {
  text: string;
  state: number;
  optional?: boolean;
  hidden?: boolean;
  status?: string;
}
interface Thing {
  id: "coins" | "runes" | (string & {});
  n: number;
  section?: number;
  text?: string;
  icon?: string;
  hidden?: boolean;
}
export interface World {
  /** false: the menu or a loading screen. */
  player?: boolean | string;
  playerAt?: number;
  health?: number;
  maxHealth?: number;
  mana?: number;
  maxMana?: number;
  fighting?: boolean;
  mission?: number;
  goals?: { text: string; state: number; optional?: boolean; hidden?: boolean; chapters?: string[]; tasks: Task[] }[];
  /** The current chapter. Those there are: this one and all that the goals name. */
  chapter?: string;
  /** The list of chapters belongs to a map loaded into the world, as in the campaign, not to the world itself. */
  mapInWorld?: boolean;
  /** The map that is played. */
  map?: string;
  /** The map is not there yet. */
  mapLoading?: boolean;
  /** kind as in the game's quick-access wheel: 2 is Blink. */
  active?: { kind: number; level: number; mana: number; costs: [number, number] }[];
  passive?: { kind: number; level: number; costs: number[] }[];
  ammo?: [number, number][];
  elixirs?: [number, number];
  things?: Thing[];
  upgrades?: { name: string; text: string; icon: string }[];
  keys?: { name: string; text?: string }[];
  /** The charms there are, each with its levels, in both lists. */
  charms?: { name: string; text: string }[][];
  specialCharms?: { name: string; text: string }[][];
  own?: { which: number; level: number }[];
  slots?: number[];
  counts?: [id: number, value: number, most: number][];
  /** A field that is elsewhere: "DishonoredPlayerPawn.m_Mana". */
  moved?: string;
  /** Leaves out the memory of the bag. */
  bagGone?: boolean;
  /** What the bag is an object of. */
  bagIs?: string;
  /** The counts are nowhere. */
  countsGone?: boolean;
  /** The pointer to the player shows at nothing that can be read. */
  dangling?: boolean;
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
  // the program and its two global values
  const [, mz] = alloc(0x400, EXE);
  mz.write("MZ");
  mz.writeUInt32LE(0x80, 0x3c);
  mz.writeUInt32LE(0x4550, 0x80);
  mz.writeUInt32LE(w.stamp ?? GAME.stamp, 0x88);
  mz.writeUInt32LE(w.size ?? GAME.size, 0xd0);
  const [, global] = alloc(4, EXE + 0x105f628);
  const [, table] = alloc(12, EXE + 0x1035674);

  const [, engineAt] = alloc(4, EXE + 0x104721c);

  const nameList: string[] = ["None"];
  const nameOf = (s: string) => (nameList.includes(s) ? nameList.indexOf(s) : nameList.push(s) - 1);
  const classes = new Map<string, number>();
  const classOf = (name: string): number => {
    if (classes.has(name)) return classes.get(name)!;
    const [address, c] = alloc(0x60);
    classes.set(name, address);
    c.writeUInt32LE(nameOf(name), 0x28);
    c.writeUInt32LE(name === "Object" ? 0 : classOf(PARENTS[name] ?? "Object"), 0x44);
    let slot: [Buffer, number] = [c, 0x48];
    const link = (size: number, id: string, offset?: number) => {
      const [p, f] = alloc(size);
      f.writeUInt32LE(nameOf(id), 0x28);
      if (offset !== undefined) f.writeUInt32LE(offset, 0x5c);
      slot[0].writeUInt32LE(p, slot[1]);
      slot = [f, 0x38];
    };
    link(0x48, "A_CONSTANT"); // shorter than a field
    link(0x60, "Decoy", 0x344);
    for (const f of FIELDS.filter((x) => x.cls === name)) link(0x60, f.name, f.at + (w.moved === `${name}.${f.name}` ? 4 : 0));
    return address;
  };
  const object = (cls: string, size: number, where?: number): [number, Buffer] => {
    const made = alloc(size, where);
    made[1].writeUInt32LE(classOf(cls), 0x30);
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
  const flags = (into: Buffer, offset: number, bits: number) => into.writeUInt32LE(bits, offset);

  if (w.player !== false) {
    const [pawnAt, pawn] = object(typeof w.player === "string" ? w.player : "DishonoredPlayerPawn", 0xc00, w.playerAt ?? 0x18000000);
    global.writeUInt32LE(pawnAt);
    pawn.writeInt32LE(w.health ?? 70, at("HEALTH"));
    pawn.writeInt32LE(w.maxHealth ?? 70, at("HEALTH_MAX"));
    pawn.writeInt32LE(w.mana ?? 0, at("MANA"));
    pawn.writeInt32LE(w.maxMana ?? 100, at("MANA_MAX"));
    flags(pawn, at("COMBAT"), w.fighting ? 0x18 : 0x10);

    const [worldAt, world] = object("WorldInfo", 0x4b0);
    const [gameAt, game] = object("DishonoredGameInfo", 0x1640);
    pawn.writeUInt32LE(worldAt, at("WORLD"));
    world.writeUInt32LE(gameAt, at("WORLD_GAME"));
    game.writeInt32LE(w.mission ?? 1, at("MISSION"));
    for (let i = 0; i < 9; i++) {
      if (i === 7) continue; // one without a name
      text(game, at("MISSION_NAMES") + 12 * i, `Mission ${i}`);
      text(game, at("MISSION_IMAGES") + 12 * i, `Picture_${i}_Large`);
    }
    const chapters = new Map<string, number>();
    const titled = (name: string) => {
      const [p, info] = object("DisTweaks_ChapterInfo", 0xb8);
      text(info, at("CHAPTER_TITLE"), `Title of ${name}`);
      return p;
    };
    const playedMap = w.map ?? "L_Mill_P";
    /** A world and the file it is in. */
    const within = (into: Buffer, file: string) => {
      const [fileAt, pack] = object("Package", 0x40);
      pack.writeUInt32LE(nameOf(file), 0x28);
      const [allAt, all] = object("World", 0x40);
      all.writeUInt32LE(nameOf("TheWorld"), 0x28);
      all.writeUInt32LE(fileAt, 0x24);
      const [levelAt, level] = object("Level", 0x44);
      level.writeUInt32LE(nameOf("PersistentLevel"), 0x28);
      level.writeUInt32LE(allAt, 0x24);
      into.writeUInt32LE(levelAt, 0x24);
    };
    const [enginePlace, engine] = object("DishonoredEngine", 0x7e4);
    engineAt.writeUInt32LE(enginePlace);
    list(engine, at("ENGINE_MAPS"), 0x38, 2, (row, i) => {
      text(row, 0, ["L_Other_P", "l_mill_p"][i]);
      text(row, 0x18, ["Other", "Mill"][i]);
    });
    for (const name of new Set([w.chapter ?? "Chapter_A", ...(w.goals ?? []).flatMap((g) => g.chapters ?? [])])) chapters.set(name, titled(name));
    game.writeUInt32LE(nameOf(w.chapter ?? "Chapter_A"), at("CHAPTER"));
    const [listAt, chapterList] = object("DisTweaks_ChapterInfoList", 0x98);
    list(chapterList, at("CHAPTER_LIST"), 12, chapters.size, (row, i) => {
      const [name, info] = [...chapters][i]!;
      row.writeUInt32LE(nameOf(name));
      row.writeUInt32LE(info, 8);
    });
    const [mapAt, map] = object("DishonoredMapInfo", 0xb8);
    map.writeUInt32LE(listAt, at("MAP_CHAPTERS"));
    within(world, w.mapInWorld === false ? playedMap : "DishonoredGameFull_P");
    if (w.mapInWorld !== false) {
      const [innerAt, inner] = object("WorldInfo", 0x4b0);
      inner.writeUInt32LE(mapAt, at("WORLD_MAP"));
      const [levelAt, level] = object("Level", 0x44);
      list(level, 0x38, 4, 1, (row) => row.writeUInt32LE(innerAt));
      const [streamAt, stream] = object("LevelStreamingPersistent", 0x44);
      stream.writeUInt32LE(w.mapLoading ? 0 : levelAt, at("STREAMING_LEVEL"));
      stream.writeUInt32LE(nameOf(playedMap), at("STREAMING_NAME"));
      list(world, at("WORLD_LEVELS"), 4, 1, (row) => row.writeUInt32LE(streamAt));
    } else world.writeUInt32LE(mapAt, at("WORLD_MAP"));
    const [controlAt, control] = object("DishonoredPlayerController", 0x700);
    const [goalsAt, goals] = object("DishonoredObjectivesComponent", 0x60);
    pawn.writeUInt32LE(controlAt, at("CONTROLLER"));
    control.writeUInt32LE(goalsAt, at("OBJECTIVES"));
    list(goals, at("GOAL_LIST"), 4, w.goals?.length ?? 0, (row, i) => {
      const g = w.goals![i]!;
      const [p, o] = object("DishonoredObjective", 0x6c);
      row.writeUInt32LE(p);
      text(o, at("GOAL_TEXT"), g.text);
      o[at("GOAL_STATE")] = g.state;
      flags(o, at("GOAL_OPTIONAL"), (g.optional ? 2 : 0) | (g.hidden ? 0x10 : 0) | 4);
      list(o, at("GOAL_CHAPTERS"), 4, g.chapters?.length ?? 0, (cell, k) => cell.writeUInt32LE(chapters.get(g.chapters![k]!)!));
      list(o, at("GOAL_TASKS"), 4, g.tasks.length, (cell, k) => {
        const t = g.tasks[k]!;
        const [q, d] = object("DishonoredTask_Custom", 0x7c);
        cell.writeUInt32LE(q);
        text(d, at("TASK_TEXT"), t.text);
        text(d, at("TASK_STATUS"), t.status);
        d[at("TASK_STATE")] = t.state;
        flags(d, at("TASK_OPTIONAL"), (t.optional ? 2 : 0) | (t.hidden ? 8 : 0));
      });
    });

    list(pawn, at("ACTIVE"), 4, w.active?.length ?? 0, (row, i) => {
      const a = w.active![i]!;
      const [p, o] = object("DishonoredActivePowerComponent_Blink", 0xec);
      const [q, t] = object("DisTweaks_ActivePowerBase", 0x15c);
      row.writeUInt32LE(p);
      o[at("POWER_KIND")] = a.kind;
      o.writeInt32LE(a.level, at("POWER_LEVEL"));
      o.writeUInt32LE(q, at("POWER_TWEAKS"));
      t.writeInt32LE(a.mana, at("COST_MANA"));
      a.costs.forEach((c, k) => t.writeInt32LE(c, at("COST_RUNES") + 4 * k));
    });
    const [passiveAt, passive] = object("DishonoredPowersComponent", 0x70);
    pawn.writeUInt32LE(passiveAt, at("POWERS"));
    list(passive, at("PASSIVE_LIST"), 0x1c, w.passive?.length ?? 0, (row, i) => {
      const p = w.passive![i]!;
      row[8] = p.kind;
      row.writeInt32LE(p.level, 0x18);
      list(row, 0xc, 16, p.costs.length, (level, k) => level.writeInt32LE(p.costs[k]!));
    });

    const [corvoAt, corvo] = object("DisTweaks_PlayerPawn", 0x720);
    const [bagAt, bag] = w.bagGone ? [0x70000000, Buffer.alloc(0x13c)] : object(w.bagIs ?? "DishonoredInventory", 0x13c);
    pawn.writeUInt32LE(corvoAt, at("TWEAKS"));
    pawn.writeUInt32LE(bagAt, at("INVENTORY"));
    list(bag, at("BAG_AMMO"), 8, w.ammo?.length ?? 0, (row, i) => w.ammo![i]!.forEach((n, k) => row.writeInt32LE(n, 4 * k)));
    (w.elixirs ?? [0, 0]).forEach((n, k) => bag.writeInt32LE(n, at("BAG_ELIXIRS") + 4 * k));
    const [money] = object("DisAbstractItem", 0x74);
    const [rune] = object("DisAbstractItem", 0x74);
    corvo.writeUInt32LE(money, at("CORVO_MONEY"));
    corvo.writeUInt32LE(rune, at("CORVO_RUNE"));
    list(bag, at("BAG_THINGS"), 12, w.things?.length ?? 0, (row, i) => {
      const t = w.things![i]!;
      let p = t.id === "coins" ? money : t.id === "runes" ? rune : 0;
      if (!p) {
        const [q, o] = object("DisAbstractItem", 0x74);
        p = q;
        text(o, at("THING_NAME"), t.id);
        text(o, at("THING_TEXT"), t.text);
        text(o, at("THING_ICON"), t.icon);
        o[at("THING_KIND")] = t.section ?? 4;
      }
      row.writeUInt32LE(p);
      row.writeInt32LE(t.n, 4);
      row.writeUInt32LE(t.hidden ? 1 : 0, 8);
    });
    list(pawn, at("UPGRADES"), 4, w.upgrades?.length ?? 0, (row, i) => {
      const u = w.upgrades![i]!;
      const [p, o] = object("DisTweaks_Upgrade", 0xec);
      row.writeUInt32LE(p);
      text(o, at("UPGRADE_NAME"), u.name);
      text(o, at("UPGRADE_TEXT"), u.text);
      text(o, at("UPGRADE_ICON"), u.icon);
    });
    if (w.keys) {
      const [ringAt, ring] = object("DisKeyRing", 0x60);
      pawn.writeUInt32LE(ringAt, at("KEYRING"));
      list(ring, at("KEYS_LIST"), 0x1c, w.keys.length, (row, i) => {
        const k = w.keys![i]!;
        text(row, 0x10, k.name);
        if (k.text === undefined) return; // one without tweaks
        const [p, o] = object("DisTweaks_Key", 0xf4);
        row.writeUInt32LE(p, 0xc);
        text(o, at("KEY_TEXT"), k.text);
      });
    }
    const [charmsAt, charms] = object("DisTweaks_WhaleBoneCharmList", 0xa4);
    corvo.writeUInt32LE(charmsAt, at("CORVO_CHARMS"));
    for (const [where, all] of [
      ["CHARMLIST_USUAL", w.charms ?? []],
      ["CHARMLIST_SPECIAL", w.specialCharms ?? []],
    ] as const)
      list(charms, at(where), 0x14, all.length, (row, i) =>
        list(row, 8, 0x1c, all[i]!.length, (level, k) => {
          text(level, 0, all[i]![k]!.name);
          text(level, 0xc, all[i]![k]!.text);
        }),
      );
    list(pawn, at("CHARMS"), 8, w.own?.length ?? 0, (row, i) => {
      row[0] = w.own![i]!.level;
      row.writeInt32LE(w.own![i]!.which, 4);
    });
    for (let i = 0; i < 10; i++) pawn.writeInt32LE(w.slots?.[i] ?? -1, at("CHARM_SLOTS") + 4 * i);
    list(pawn, at("STATS"), 12, w.counts?.length ?? 0, (row, i) => {
      const [id, value, most] = w.counts![i]!;
      row[0] = id;
      row.writeFloatLE(value, 4);
      row.writeInt32LE(most, 8);
    });
  }

  if (w.countsGone) [...pieces.values()].find((b) => b.length === 0xc00)!.writeUInt32LE(0x72000000, at("STATS"));
  if (w.dangling) global.writeUInt32LE(0x73000000);

  const entries = nameList.map((s) => {
    const [p, e] = alloc(0x60);
    e.write(s, 0x10, "latin1");
    return p;
  });
  list(table, 0, 4, entries.length, (row, i) => row.writeUInt32LE(entries[i]!));
  return memoryFile(pieces);
}
