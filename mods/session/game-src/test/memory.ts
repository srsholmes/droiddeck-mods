/** A made-up game on Unreal Engine 4 in memory: classes with their lists of fields, names and things as game-src/fields.h says. Nothing here is from the game. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { memoryFile } from "@mods/cli/testing";

const header = readFileSync(join(import.meta.dirname, "../fields.h"), "utf8");
const number = (name: string) => Number(new RegExp(`#define ${name} (0x[0-9A-Fa-f]+|\\d+)`).exec(header)![1]);
const ids = /enum \{ (INSTANCE[^}]+), NCLASSES \}/.exec(header)![1]!.split(", ");
const classNames = [.../#define CLASS_NAMES \{([\s\S]*?)\}/.exec(header)![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]!);
const KINDS: Record<string, [name: string, size: number]> = {
  OBJECT: ["ObjectProperty", 8],
  LIST: ["ArrayProperty", 16],
  STRUCT: ["StructProperty", 12],
  BYTE: ["ByteProperty", 1],
  BIT: ["BoolProperty", 1],
  WHOLE: ["IntProperty", 4],
  WORDS: ["TextProperty", 24],
  CURVE: ["StructProperty", 0x70],
  BOUNDS: ["StructProperty", 28],
  NEEDS: ["StructProperty", 56],
  NAMED: ["NameProperty", 8],
};
const EXE = 0x7ff612340000; // where plat_fake.c says the game is
const HEAP = 0x20000000000;
const ROOM = 0x400000;
export const BUILD = {
  stamp: number("BUILD_STAMP"),
  size: number("BUILD_SIZE"),
};

/** Which class comes from which. */
const PARENTS: Record<string, string> = {
  GameInstance: "Object",
  SessionGameInstance: "GameInstance",
  Player: "Object",
  LocalPlayer: "Player",
  Actor: "Object",
  Controller: "Actor",
  SessionPlayerController: "Controller",
  Character: "Actor",
  SkaterCharacterBase: "Character",
  Spectator: "Actor",
  SceneComponent: "Object",
  MovementComponent: "Object",
  CharacterMovementComponent: "MovementComponent",
  StaticMeshComponent: "SceneComponent",
  InstancedStaticMeshComponent: "StaticMeshComponent",
  FoliageInstancedStaticMeshComponent: "InstancedStaticMeshComponent",
  StaticMesh: "Object",
  InstancedFoliageActor: "Actor",
  LODActor: "Actor",
  QuestManager: "Actor",
  ChallengeManager: "Actor",
  QuestDefinition: "Object",
  QuestStepDefinition: "Object",
  ChallengeDefinitionBase: "Object",
  TrickChallengeDefinition: "ChallengeDefinitionBase",
  LineChallengeDefinition: "ChallengeDefinitionBase",
  PlayerProfile: "Object",
  StringTable: "Object",
  MapSelectDataAsset: "Object",
  World: "Object",
  Level: "Object",
  SplineComponent: "SceneComponent",
  GrindSplineComponent: "SplineComponent",
  StaticMeshActor: "Actor",
  BP_Bench_C: "Actor",
  SkateEventLocationTriggerBox: "Actor",
  BP_Challenge_C: "SkateEventLocationTriggerBox",
  LoadLevelTrigger: "Actor",
  PlayerStart: "Actor",
  TransitNode: "PlayerStart",
  TransitDataAsset: "Object",
  SkateShop: "Actor",
  QuestGiver: "Actor",
  NPCQuestGiver: "QuestGiver",
};
const STEP_SIZE = 0x100;
/** Where the own fields of a class start at the earliest: before that is what is in no list. */
const START: Record<string, number> = {
  SceneComponent: 0x28,
  SplineComponent: 0x200,
  StaticMeshComponent: 0x200,
  Level: 0xb0,
};
const FIELDS = [...header.matchAll(/F\((\w+), (\w+), "(\w+)", (\w+)\)/g)].map(([, short, id, name, kind]) => ({
  cls: classNames[ids.indexOf(short!)]!,
  id: id!,
  name: name!,
  kind: kind!,
}));

/** A text: as it is, or `table/key` out of a table of strings; `unread`: the game has not shown it yet. */
export type Words = string | { table: string; key: string; unread?: boolean };
/** A mesh: where the middle of its box is, and half its size, in cm. */
export interface Shape {
  name?: string;
  origin?: [number, number, number];
  half: [number, number, number];
}
export interface Trick {
  id: string;
  level?: string;
  title?: Words;
  text?: Words;
  track?: Words;
  places?: [from: string, to: string][];
  scope?: number;
  cls?: string;
}
export interface Quest {
  id: string;
  title?: Words;
  text?: Words;
  level?: string;
  /** Ids of missions that come before it; `named`: kept as names, not as the definitions. */
  needs?: string[];
  named?: boolean;
  steps?: {
    text?: Words;
    level?: string;
    challenge?: string;
    giver?: string;
    node?: string;
  }[];
}
export interface Profile {
  /** Strings of JSON, as the game keeps them. */
  historic?: string[];
  count?: number;
  /** One list of strings for each save. */
  saves?: string[][];
  /** Missions that were done, in every save. */
  past?: string[];
  version?: string;
}
/** Something that stands in the level. */
export interface Placed {
  cls: string;
  at?: [number, number, number];
  /** Degrees, from X to Y. */
  turned?: number;
  size?: number;
  /** Instead of these three: how it is turned (4 numbers), 4 for where, 4 for how large, as the engine keeps them. */
  stands?: number[];
  rails?: {
    points: number[][];
    type?: number;
    off?: boolean;
    curved?: boolean;
    loops?: boolean;
    at?: [number, number, number];
    /** put there by hand, not by its blueprint */ added?: boolean;
  }[];
  /** What it looks like; on its root, unless `hangs`: on a piece that its blueprint made. */
  mesh?: string;
  hangs?: boolean;
  hidden?: boolean;
  /** The same mesh many times: where each stands, seen from the thing, or a whole matrix. */
  many?: number[][];
  /** _uniqueName */
  giver?: string;
  /** _quests: ids of missions. */
  gives?: string[];
  /** _locationType and _locationName. */
  event?: [type: number, name: string];
  /** PlayerStartTag */
  tag?: string;
  /** In this part of the level; 0 is the one the skater is in. */
  part?: number;
  /** Nothing but noise in its place. */
  broken?: boolean;
}
export interface World {
  placed?: Placed[];
  /** Parts of the level that are loaded. */
  parts?: number;
  /** The lists of what these parts hold can't be read. */
  lostParts?: number[];
  /** The place of a piece is kept somewhere else. */
  otherPlaces?: boolean;
  /** What is played. "ghost" is something that is no character, as in a menu; false: nobody. */
  pawn?: "skater" | "ghost" | false;
  mode?: number;
  custom?: number;
  velocity?: [number, number, number];
  at?: [number, number, number];
  /** Classes the game has not loaded yet: their place is empty. */
  unborn?: string[];
  /** So many things are made before the game instance, each with a good part of a page to itself. */
  crowd?: number;
  /** Nothing moves. */
  paused?: boolean;
  level?: string;
  maps?: [level: string, label: string][];
  /** The stops of all levels: tag, level, and what the map menu calls it. */
  stops?: [tag: string, level: string, label: string][];
  /** So much further with every move, in cm. */
  stride?: number;
  stamp?: number;
  /** Fields that have another name in this build. */
  renamed?: string[];
  /** Every field this much further on. */
  shift?: number;
  shapes?: Record<string, Shape>;
  /** Tables of strings: what the player's language says for a key. */
  tables?: Record<string, Record<string, string>>;
  /** The objects that hold them are not met. */
  lostTables?: boolean;
  /** The challenges and the missions there are. Without them their managers are not in the level. */
  tricks?: Trick[];
  quests?: Quest[];
  /** The managers are there, and their lists are still empty. */
  emptyLists?: boolean;
  /** undefined: not loaded yet */
  profile?: Profile;
  /** Bytes, for more than the usual. */
  room?: number;
  /** The program without its tables. */
  noTables?: boolean;
}

export function memory(w: World): Buffer {
  const room = w.room ?? ROOM;
  const heap = Buffer.alloc(room);
  let end = 0x10000;
  const take = (size: number, align = 16) => {
    const at = Math.ceil(end / align) * align;
    end = at + size;
    if (end > room) throw new Error("the made-up game is too large");
    return HEAP + at;
  };
  const put8 = (at: number, n: number) => heap.writeUInt8(n, at - HEAP);
  const put32 = (at: number, n: number) => heap.writeUInt32LE(n >>> 0, at - HEAP);
  const ptr = (at: number, n: number) => heap.writeBigUInt64LE(BigInt(n), at - HEAP);
  const float = (at: number, n: number) => heap.writeFloatLE(n, at - HEAP);

  // names: one block, "None" and "ByteProperty" first as in every game
  const block = take(0x20000);
  let full = 0;
  const met = new Map<string, number>();
  const name = (s: string): number => {
    const known = met.get(s);
    if (known !== undefined) return known;
    const id = full / 2;
    heap.writeUInt16LE((s.length << 6) | 0b101010, block + full - HEAP);
    heap.write(s, block + full + 2 - HEAP, "latin1");
    full += 2 + s.length + (s.length & 1);
    met.set(s, id);
    return id;
  };
  (name("None"), name("ByteProperty"));
  (name("My_Custom_Park"), name("Mill"), name("SkateShop"), name("PersistentLevel")); // a name keeps its number as long as the game runs

  // objects: a few hundred that are never freed, then the others
  const things: number[] = [];
  const first = 300;
  const make = (cls: number, called: string, size: number, { outer = 0, flags = 0, n = 0 } = {}) => {
    const at = take(size);
    put32(at + number("OBJ_FLAGS"), flags);
    ptr(at + number("OBJ_CLASS"), cls);
    (put32(at + number("OBJ_NAME"), name(called)), put32(at + number("OBJ_NAME") + 4, n));
    ptr(at + number("OBJ_OUTER"), outer);
    put32(at + number("OBJ_INDEX"), things.length);
    things.push(at);
    return at;
  };
  const meta = make(0, "Class", 0x100);
  const classes = new Map([["Object", make(meta, "Object", 0x100)]]);
  const kinds = new Map<string, number>();
  const kindOf = (s: string) => {
    if (!kinds.has(s)) {
      const at = take(0x20);
      put32(at, name(s));
      kinds.set(s, at);
    }
    return kinds.get(s)!;
  };
  const places = new Map<string, number>();
  const ends = new Map([["Object", 0x28]]);
  const classOf = (s: string): number => {
    const known = classes.get(s);
    if (known) return known;
    const parent = classOf(PARENTS[s]!);
    const at = make(meta, s, 0x100);
    classes.set(s, at);
    ptr(at + number("CLASS_SUPER"), parent);
    let free = s === "QuestStepDefinition" ? 0 : Math.max(START[s] ?? 0, ends.get(PARENTS[s]!)! + (w.shift ?? 0));
    let link = at + number("CLASS_FIELDS");
    const field = (called: string, kind: string, size: number, where: number, bit = 0) => {
      const f = take(0x80);
      (ptr(link, f), (link = f + number("FIELD_NEXT")));
      ptr(f + number("FIELD_KIND"), kindOf(kind));
      put32(f + number("FIELD_NAME"), name(called));
      (put32(f + number("FIELD_SIZE"), size), put32(f + number("FIELD_AT"), where));
      (put8(f + number("FIELD_BIT"), 1), put8(f + number("FIELD_BIT") + 1, 1), put8(f + number("FIELD_BIT") + 2, bit), put8(f + number("FIELD_BIT") + 3, bit));
      return f;
    };
    const own = FIELDS.filter((x) => x.cls === s);
    for (const f of own) {
      const same = own.find((x) => x.name === f.name)!;
      if (same !== f) {
        places.set(f.id, places.get(same.id)!); // one field, read by two parts of the helper
        continue;
      }
      const [kind, size] = KINDS[f.kind]!;
      field(`Other${f.name}`, "IntProperty", 4, (free = Math.ceil(free / 8) * 8));
      free += 8;
      const bit = f.kind === "BIT";
      const made = field(w.renamed?.includes(f.name) ? `${f.name}2` : f.name, kind, size, free, bit ? 4 : 0);
      if (f.id === "QUEST_STEPS") {
        const row = classOf("QuestStepDefinition");
        const inner = take(0x80);
        (ptr(made + number("FIELD_ROW"), inner),
          ptr(inner + number("FIELD_KIND"), kindOf("StructProperty")),
          put32(inner + number("FIELD_SIZE"), STEP_SIZE),
          ptr(inner + number("FIELD_ROW"), row));
      }
      (places.set(f.id, free + (bit ? 1 : 0)), (free += size + (bit ? 7 : 0)));
    }
    ends.set(s, free);
    return at;
  };
  for (const s of Object.keys(PARENTS)) classOf(s);
  while (things.length < first) make(classOf("Object"), "Filler", 0x28);
  make(classOf("SessionGameInstance"), "Default__SessionGameInstance", 0x400, {
    flags: number("FLAG_DEFAULTS"),
  });
  const at = (thing: number, id: string) => thing + places.get(id)!;
  const string = (s: string, where: number) => {
    const chars = take(2 * s.length + 2);
    heap.write(s, chars - HEAP, "utf16le");
    (ptr(where, chars), put32(where + 8, s.length + 1), put32(where + 12, s.length + 1));
  };
  const text = (s: string, where: number, translated = false) => {
    const data = take(0x60);
    (ptr(data, EXE + 0x1000), ptr(data + 8, EXE + 0x1100)); // what it can do, in the program
    if (translated) {
      string("the source", data + 0x28);
      const shown = take(16);
      (string(s, shown), ptr(data + 0x38, shown));
    } else string(s, data + 0x28);
    ptr(where, data);
  };
  /** As the engine keeps one: a list nothing was ever in lies nowhere. */
  const list = (where: number, n: number, rows: number) => (ptr(where, n && rows), put32(where + 8, n), put32(where + 12, n && n + 2));

  // a table of strings: an object that points at it, and in it rows of key, entry; an entry knows its table, its source and what is shown
  const entries = new Map<string, { entry: number; id: number; key: string }>();
  const stringTables = Object.entries({ ...w.tables }).map(([called, of]) => {
    const keys = Object.entries(of);
    const table = take(0x60);
    const rows = take(number("TABLE_ENTRY") * (keys.length + 1));
    ptr(table, table);
    list(table + number("TABLE_ROWS"), keys.length + 1, rows); // the last row is empty
    keys.forEach(([key, says], i) => {
      const entry = take(0x40);
      const shown = take(16);
      (ptr(entry, table), string("the source", entry + number("ENTRY_SOURCE")), string(says, shown), ptr(entry + number("ENTRY_SHOWN"), shown));
      (string(key, rows + i * number("TABLE_ENTRY")), ptr(rows + i * number("TABLE_ENTRY") + 16, entry));
      entries.set(`${called}/${key}`, {
        entry,
        id: name(`/Game/Data/Of/This/Made/Up/Game/Localization/Tables/${called}.${called}`),
        key,
      });
    });
    return { called, table };
  });
  const words = (s: Words | undefined, where: number) => {
    if (s === undefined) return;
    if (typeof s === "string") return text(s, where);
    const { entry, id, key } = entries.get(`${s.table}/${s.key}`)!;
    const [data, k] = [take(0x60), take(0x60)];
    (ptr(data, EXE + 0x1000), ptr(data + 8, EXE + 0x1100), ptr(data + number("TEXT_KEY"), k), ptr(where, data));
    (ptr(k, k), put32(k + number("KEY_TABLE"), id), string(key, k + number("KEY_STRING")));
    if (!s.unread) ptr(k + number("KEY_ENTRY"), entry);
  };
  for (let i = 0; i < (w.crowd ?? 0); i++) make(classOf("Object"), "Crowd", 0x400);
  const maps = make(classOf("MapSelectDataAsset"), "Maps", 0x80);
  const rows = take(number("MAP_ROW") * Math.max(1, w.maps?.length ?? 0));
  w.maps?.forEach(([level, label], i) => {
    put32(rows + i * number("MAP_ROW"), name(level));
    text(label, rows + i * number("MAP_ROW") + number("MAP_LABEL"), true);
  });
  list(maps + number("MAPS_LIST"), w.maps?.length ?? 0, rows);
  // these come out of a table of strings: text, key, entry, the translated string
  const fromTable = (s: string, where: number, shown = true) => {
    const [data, key, entry, table] = [take(0x60), take(0x60), take(0x40), take(0x40)];
    (ptr(data, EXE + 0x1000), ptr(data + 8, EXE + 0x1100), ptr(data + 0x18, key), ptr(where, data));
    (ptr(key, key),
      put32(key + number("KEY_TABLE"), name("PST_Stops.PST_Stops")),
      string("TXT_A_Key", key + number("KEY_STRING")),
      ptr(key + number("KEY_ENTRY"), entry));
    (ptr(table, table), ptr(entry, table), string(shown ? "the source" : s, entry + number("ENTRY_SOURCE")));
    if (!shown) return;
    const room = take(16);
    (string(s, room), ptr(entry + number("ENTRY_SHOWN"), room));
  };
  const stops = make(classOf("TransitDataAsset"), "Stops", 0x80);
  const stopRows = take(number("STOP_ROW") * Math.max(1, w.stops?.length ?? 0));
  w.stops?.forEach(([tag, level, label], i) => {
    const row = stopRows + i * number("STOP_ROW");
    (put32(row + number("STOP_ID"), name(tag)), put32(row + number("STOP_LEVEL"), name(level)));
    fromTable(label, row + number("STOP_NAME"), i % 2 === 0);
  });
  list(stops + number("STOPS_LIST"), w.stops?.length ?? 0, stopRows);

  const world = make(classOf("World"), w.level ?? "Yard_Persistent", 0x200);
  const levels = Array.from({ length: 4 }, () => make(classOf("Level"), "PersistentLevel", 0x200, { outer: world }));
  const level = levels[0]!;
  const levelList = take(8 * levels.length);
  levels.forEach((l, i) => (ptr(levelList + 8 * i, l), ptr(at(l, "LEVEL_WORLD"), world)));
  list(at(world, "LEVELS"), w.parts ?? 1, levelList);
  const stand = (piece: number, [x, y, z]: number[], turned = 0, size = 1) => {
    const p = piece + number("WORLD_AT") + (w.otherPlaces ? 4 : 0);
    const half = (turned * Math.PI) / 360;
    [0, 0, Math.sin(half), Math.cos(half), x!, y!, z!, 0, size, size, size, 0].forEach((n, i) => float(p + 4 * i, n));
  };
  const instance = make(classOf("SessionGameInstance"), "SessionGameInstance", 0x400, { n: 7 });
  (ptr(instance + number("MAPS_AT"), maps), ptr(instance + number("STOPS_AT"), stops));
  const player = make(classOf("LocalPlayer"), "LocalPlayer", 0x100);
  const players = take(8);
  (ptr(players, player), list(at(instance, "PLAYERS"), 1, players));
  const control = make(classOf("SessionPlayerController"), "Controller", 0x900, { outer: level });
  ptr(at(player, "CONTROLLER"), control);
  if (w.pawn !== false) {
    const pawn = make(classOf(w.pawn === "ghost" ? "Spectator" : "SkaterCharacterBase"), "Pawn", 0x400, { outer: level });
    ptr(at(control, "PAWN"), pawn);
    const root = make(classOf("SceneComponent"), "Root", 0x200);
    ptr(at(pawn, "ROOT"), root);
    w.at?.forEach((n, i) => float(at(root, "LOCATION") + 4 * i, n));
    stand(root, w.at ?? [0, 0, 0]);
    const move = make(classOf("CharacterMovementComponent"), "Move", 0x200);
    (w.velocity ?? [300, 400, 0]).forEach((n, i) => float(at(move, "VELOCITY") + 4 * i, n));
    (put8(at(move, "MODE"), w.mode ?? 6), put8(at(move, "CUSTOM"), w.custom ?? 1));
    if (w.pawn !== "ghost") ptr(at(pawn, "MOVEMENT"), move);
  }
  // the definitions of the game, and what the player has of them
  const named = (s: string | undefined, where: number) => put32(where, name(s ?? "None"));
  const challenges = new Map<string, number>();
  const definitions = (w.tricks ?? []).map((c) => {
    const d = make(classOf(c.cls ?? "TrickChallengeDefinition"), c.id, 0x200);
    (put32(at(d, "SCOPE"), c.scope ?? number("HISTORIC")), named(c.level, at(d, "CHALLENGE_LEVEL")));
    const rows = take(number("PLACE_ROW") * Math.max(1, c.places?.length ?? 0));
    c.places?.forEach(([from, to], i) => (named(from, rows + i * number("PLACE_ROW")), named(to, rows + i * number("PLACE_ROW") + 8)));
    list(at(d, "PLACES"), c.places?.length ?? 0, rows);
    (words(c.title, at(d, "CHALLENGE_NAME")), words(c.text, at(d, "CHALLENGE_SHORT")), words(c.track, at(d, "CHALLENGE_TRACK")));
    challenges.set(c.id, d);
    return d;
  });
  const quests = (w.quests ?? []).map((q) => {
    const d = make(classOf("QuestDefinition"), q.id, 0x200);
    (words(q.title, at(d, "QUEST_NAME")), words(q.text, at(d, "QUEST_ABOUT")), named(q.level, at(d, "QUEST_LEVEL")));
    const rows = take(STEP_SIZE * Math.max(1, q.steps?.length ?? 0));
    q.steps?.forEach((s, i) => {
      const row = rows + i * STEP_SIZE;
      (words(s.text, at(row, "STEP_ABOUT")), named(s.level, at(row, "STEP_LEVEL")), named(s.giver, at(row, "STEP_GIVER")), named(s.node, at(row, "STEP_NODE")));
      if (s.challenge) ptr(at(row, "STEP_CHALLENGE"), challenges.get(s.challenge)!);
    });
    list(at(d, "QUEST_STEPS"), q.steps?.length ?? 0, rows);
    return d;
  });
  const listOf = (found: number[], where: number) => {
    const rows = take(8 * Math.max(1, found.length));
    found.forEach((p, i) => ptr(rows + 8 * i, p));
    list(where, found.length, rows);
  };
  w.quests?.forEach((q, i) => {
    if (!q.needs) return;
    const needs = at(quests[i]!, "QUEST_NEEDS");
    const of = (id: string) => quests[w.quests!.findIndex((x) => x.id === id)]!;
    if (q.needs.length === 1 && !q.named) return ptr(needs + 8, of(q.needs[0]!));
    const rows = take(8 * q.needs.length);
    q.needs.forEach((id, k) => (q.named ? put32(rows + 8 * k, name(id)) : ptr(rows + 8 * k, of(id))));
    list(needs + 16, q.needs.length, rows);
  });
  const managers = [] as number[];
  const manager = (cls: string, id: string, found: number[]) => {
    const m = make(classOf(cls), cls, 0x300, { outer: level });
    (managers.push(m), listOf(found, at(m, id)));
    if (w.emptyLists) put32(at(m, id) + 8, 0);
  };
  if (w.tricks) manager("ChallengeManager", "CHALLENGE_LIST", definitions);
  if (w.quests) manager("QuestManager", "QUEST_LIST", quests);
  for (const { called, table } of w.lostTables ? [] : stringTables) ptr(make(classOf("StringTable"), called, 0x80) + number("TABLE_AT"), table);
  if (w.profile) {
    const { historic = [], count, saves = [[]], past = [], version = "1.0.1" } = w.profile;
    const p = make(classOf("PlayerProfile"), "PlayerProfile", 0x800, {
      outer: instance,
    });
    ptr(at(instance, "HOME_PROFILE"), p);
    const strings = (all: string[], where: number) => {
      const rows = take(16 * Math.max(1, all.length));
      all.forEach((s, i) => string(s, rows + 16 * i));
      list(where, all.length, rows);
    };
    (string(version, p + number("DONE_AT")), string(version, p + number("WORK_AT")));
    strings(historic, p + number("DONE_AT") + number("DONE_HISTORIC"));
    put32(p + number("DONE_AT") + number("DONE_COUNT"), count ?? historic.filter((s) => s.includes('"isCompleted":true')).length);
    const rows = take(number("WORK_ROW") * saves.length);
    saves.forEach((active, i) => {
      const row = rows + number("WORK_ROW") * i;
      (put32(row, name(`Save_${i}`)), strings(active, row + number("WORK_VALUE") + number("WORK_ACTIVE")));
      const done = take(8 * Math.max(1, past.length));
      past.forEach((id, k) => put32(done + 8 * k, name(id)));
      list(row + number("WORK_VALUE") + number("WORK_PAST"), past.length, done);
    });
    list(p + number("WORK_AT") + number("WORK_SAVES"), saves.length, rows);
  }
  const shapes = new Map<string, number>();
  const shapeOf = (called: string): number => {
    const known = shapes.get(called);
    if (known) return known;
    const { origin = [0, 0, 0], half, name: as = called } = w.shapes![called]!;
    const m = make(classOf("StaticMesh"), as, 0x200);
    ([...origin, ...half, Math.hypot(...half)].forEach((n, i) => float(at(m, "SHAPE_BOUNDS") + 4 * i, n)), shapes.set(called, m));
    return m;
  };
  // last, so that nothing else moves when more of them are there
  const actors = levels.map((_, i) => (i ? [] : [...managers]));
  for (const a of w.placed ?? []) {
    const part = a.part ?? 0;
    const here = a.at ?? [0, 0, 0];
    const actor = make(classOf(a.cls), "Thing", 0x300, {
      outer: levels[part]!,
    });
    actors[part]!.push(actor);
    if (a.broken) {
      for (let i = 0; i < 0x300; i += 4) put32(actor + i, (i * 2654435761) ^ 0x5bd1e995);
      continue;
    }
    const looks = (piece: number) => {
      ptr(at(piece, "PIECE_SHAPE"), shapeOf(a.mesh!));
      if (!a.many) return;
      const rows = take(number("ROW_SIZE") * a.many.length);
      a.many.forEach((m, i) =>
        (m.length === 16 ? m : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...m, 1]).forEach((n, k) => float(rows + i * number("ROW_SIZE") + 4 * k, n)),
      );
      list(at(piece, "ROWS"), a.many.length, rows);
    };
    const kind = a.many ? (a.cls === "InstancedFoliageActor" ? "FoliageInstancedStaticMeshComponent" : "InstancedStaticMeshComponent") : "StaticMeshComponent";
    const own = a.mesh && !a.hangs && a.cls !== "InstancedFoliageActor";
    const component = (cls: string) => {
      const c = make(classOf(cls), "Root", 0x500, { outer: actor });
      (put8(at(c, "JOINT_SHOWN"), a.hidden ? 0xfb : 0xff),
        put8(at(c, "JOINT_HIDDEN"), 0xfb),
        a.stands ? a.stands.forEach((n, i) => float(c + number("WORLD_AT") + 4 * i, n)) : stand(c, here, a.turned, a.size));
      return c;
    };
    const root = component(own ? kind : "SceneComponent");
    ptr(at(actor, "PLACED_ROOT"), root);
    if (own) looks(root);
    const built = [root];
    if (a.mesh && !own) {
      const piece = component(kind);
      looks(piece);
      if (a.hangs) built.push(piece);
      else listOf([piece], at(root, "JOINT_CHILDREN"));
    }
    const added: number[] = [];
    for (const r of a.rails ?? []) {
      const rail = make(classOf("GrindSplineComponent"), "GrindSpline", 0x400, {
        outer: actor,
      });
      (r.added ? added : built).push(rail);
      stand(rail, r.at ?? here, a.turned, a.size);
      put8(at(rail, "CAN_GRIND"), r.off ? 0xfb : 4);
      put8(at(rail, "GRIND_TYPE"), r.type ?? 1);
      const knots = take(number("KNOT") * Math.max(1, r.points.length));
      r.points.forEach((p, i) => {
        const k = knots + number("KNOT") * i;
        float(k, i);
        p.slice(0, 3).forEach((n, x) => float(k + 4 + 4 * x, n));
        // the way it leaves and arrives, for the curved ones
        for (const from of [0x10, 0x1c]) p.slice(3).forEach((n, x) => float(k + from + 4 * x, n));
        put8(k + 0x28, r.curved ? 3 : 0);
      });
      list(at(rail, "CURVES"), r.points.length, knots);
      if (r.loops) put8(at(rail, "CURVES") + number("CURVE_LOOPS"), 1);
    }
    for (const [id, found] of [
      ["BUILT", built],
      ["ADDED", added],
    ] as const) {
      if (!found.length) continue;
      const rows = take(8 * found.length);
      found.forEach((p, i) => ptr(rows + 8 * i, p));
      list(at(actor, id), found.length, rows);
    }
    if (a.tag) put32(at(actor, "STOP_TAG"), name(a.tag));
    if (a.event) (put8(at(actor, "EVENT_TYPE"), a.event[0]), put32(at(actor, "EVENT_ID"), name(a.event[1])));
    if (a.giver) put32(at(actor, "GIVER_ID"), name(a.giver));
    if (a.gives) listOf(a.gives.map((id) => quests[w.quests!.findIndex((q) => q.id === id)]!), at(actor, "GIVER_QUESTS")); // prettier-ignore
  }
  actors.forEach((found, i) => {
    const rows = take(8 * Math.max(1, found.length));
    found.forEach((p, k) => ptr(rows + 8 * k, p));
    list(at(levels[i]!, "LEVEL_WORLD") - number("LEVEL_ACTORS"), found.length, w.lostParts?.includes(i) ? 0x10 : rows);
  });
  for (const s of w.unborn ?? []) heap.fill(0, classOf(s) - HEAP, classOf(s) - HEAP + 0x100);
  make(classOf("Object"), "Last", 0x28);

  const piece = take(24 * things.length);
  things.forEach((t, i) => ptr(piece + 24 * i, t));
  const pieces = take(8);
  ptr(pieces, piece);

  // the program: its head, a part that is only read and one with data
  const head = Buffer.alloc(0x400);
  (head.write("MZ"), head.writeUInt32LE(0x80, 0x3c));
  (head.write("PE\0\0", 0x80, "latin1"), head.writeUInt16LE(2, 0x86), head.writeUInt16LE(0xf0, 0x94));
  (head.writeUInt32LE(w.stamp ?? BUILD.stamp, 0x88), head.writeUInt32LE(BUILD.size, 0x80 + 0x50));
  const section = (i: number, called: string, from: number, size: number, flags: number) => {
    const s = 0x80 + 24 + 0xf0 + 40 * i;
    (head.write(called, s, "latin1"), head.writeUInt32LE(size, s + 8), head.writeUInt32LE(from, s + 12), head.writeUInt32LE(flags, s + 36));
  };
  const data = Buffer.alloc(0x22000);
  (section(0, ".text", 0x1000, 0x1000, 0x60000020), section(1, ".data", 0x4000, data.length, 0xc0000040));
  for (let i = 0; i < data.length; i += 8) data.writeBigUInt64LE(i % 48 ? BigInt(HEAP + i) : 3n, i); // plenty of pointers that are neither
  if (!w.noTables) {
    const pool = 0x10000 - 8; // across the end of a piece of the search
    data.fill(0, pool, pool + 0x10000);
    (data.writeUInt32LE(0, pool + 8), data.writeUInt32LE(full, pool + 12), data.writeBigUInt64LE(BigInt(block), pool + 16));
    const table = 0x1000;
    (data.writeUInt32LE(first, table - 16), data.writeBigUInt64LE(BigInt(pieces), table), data.writeBigUInt64LE(0n, table + 8));
    (data.writeUInt32LE(2 * 65536, table + 16),
      data.writeUInt32LE(things.length, table + 20),
      data.writeUInt32LE(2, table + 24),
      data.writeUInt32LE(1, table + 28));
  }
  return memoryFile([
    [EXE, head],
    [EXE + 0x4000, data],
    [HEAP, heap],
  ]);
}
