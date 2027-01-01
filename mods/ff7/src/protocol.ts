import { defineProtocol, v } from "@mods/kit";

const base64 = v.pipe(v.string(), v.regex(/^[A-Za-z0-9+/]*={0,2}$/));
const uint = v.pipe(v.number(), v.integer(), v.minValue(0));
const int = v.pipe(v.number(), v.integer());
/** [section number, its length in bytes]: the sections of FF7's field file that follow each other in `data`. */
const sections = v.array(v.tuple([uint, uint]));

/** "calm": no random fights. "attack": the party attacks by itself. "voice": lines with a recorded voice go on alone; FFNx has this on from the start. */
const switches = ["calm", "attack", "voice"] as const;
/** What FFNx does once: skip the film that plays, stop or start the music while a fight is paused, soft reset. */
const keys = ["film", "music", "reset"] as const;
export const SPEEDS = [1, 1.5, 2, 3, 4, 8] as const;

/** Half of the field file the game has in memory. Both halves together are one painted scene with its floor, doors and scripts. */
const scenePart = v.object({
  /** Goes up by one for each scene sent. Halves belong together when `rev` is the same. */
  rev: uint,
  /** Field number, as in FF7's maplist. */
  id: uint,
  /** Length of both halves together, in bytes. */
  total: uint,
  sections,
  data: base64,
});

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and game-src/reader.c all follow this file. A field is left out when it is unknown.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. When `supported` is false, nothing else follows. */
    hello: v.object({
      /** Version of our msacm32.dll. */
      helper: v.string(),
      /** True only for the 1.02 US exe that 7th Heaven starts. */
      supported: v.boolean(),
      exe: v.string(),
      /** Entry point of the exe, hexadecimal. */
      entry: v.string(),
      /** How many of the known code addresses were as expected, out of `checksOf`. */
      checks: uint,
      checksOf: uint,
      /** Files of the game the page may read, as paths from the game's folder. Each is missing when it was not found. */
      files: v.optional(
        v.object({
          /** kernel2.bin: names of items, spells and materia. */
          names: v.optional(v.string()),
          /** menu_us.lgp: the faces. */
          menu: v.optional(v.string()),
        }),
      ),
    }),
    mode: v.object({
      /** What is on the top screen. "other": minigames and short changes of scene. */
      mode: v.picklist(["field", "battle", "world", "menu", "title", "other"]),
      /** False until a save is loaded or a new game started. */
      inGame: v.boolean(),
      /** True while you are out on the world map, also behind a menu or a fight. Missing otherwise. */
      world: v.optional(v.literal(true)),
    }),
    /** The game's own tables as loaded, so gameplay mods show their own numbers. Each is missing if it was not found. */
    kernel: v.object({
      /** 128 records of 28 bytes: spells, summons, enemy skills. */
      attacks: v.optional(base64),
      /** 128 records of 44 bytes. */
      weapons: v.optional(base64),
      /** 32 records of 36 bytes. */
      armour: v.optional(base64),
      /** 96 records of 20 bytes. */
      materia: v.optional(base64),
    }),
    /**
     * The names the game shows, as sections of kernel2.bin in its memory: an offset for each text, then the texts.
     * With a mod they differ from the file in the folder. Missing when they were not found; the file has to do then.
     */
    names: v.object({ attacks: base64, items: base64, weapons: base64, armour: base64, accessories: base64, materia: base64 }),
    party: v.object({
      /** Story progress, 0 to 1999 or so. */
      moment: uint,
      gil: uint,
      /** Name of the place, as the menu shows it. Missing before the first one. */
      place: v.optional(v.string()),
      /** The player's window colours, 0-255 red, green, blue: upper left, upper right, lower left, lower right. Missing until the game has set them. */
      window: v.optional(v.pipe(v.array(v.tuple([uint, uint, uint])), v.length(4))),
      members: v.pipe(
        v.array(
          v.object({
            /** Place in the party, 0 to 2. */
            slot: uint,
            /** 0 Cloud, 1 Barret, 2 Tifa, 3 Aerith, 4 Red XIII, 5 Yuffie, 6 Cait Sith, 7 Vincent, 8 Cid; in the flashback 9 young Cloud, 10 Sephiroth. */
            id: uint,
            /** As the player spelled it. */
            name: v.optional(v.string()),
            level: uint,
            hp: uint,
            maxHp: uint,
            mp: uint,
            maxMp: uint,
            weapon: uint,
            armour: uint,
            /** [slot, materia number, AP]: slots 0-7 weapon, 8-15 armour. AP 16777215 means mastered; for Enemy Skill it is a bit per skill. */
            materia: v.array(v.tuple([uint, uint, uint])),
          }),
        ),
        v.maxLength(3),
      ),
    }),
    /** The story's 1280 bytes of switches from the save: which chests are open, and so on. */
    vars: v.object({ bits: base64 }),
    /** Where you are on a field, while on one. Stays as it was during a fight. */
    field: v.object({
      id: uint,
      /** The `rev` of the scene this belongs to. Missing while a scene loads. */
      rev: v.optional(uint),
      /** True while a scene of the story plays and you cannot move. */
      busy: v.optional(v.boolean()),
      /** Your spot in field units: x, y, height. */
      you: v.optional(v.tuple([int, int, int])),
      /** Numbers of the field models on view. */
      shown: v.optional(v.array(uint)),
      /** Script entities whose line on the floor is switched off. */
      linesOff: v.optional(v.array(uint)),
    }),
    sceneA: scenePart,
    sceneB: scenePart,
    /** The fight. All lists are empty outside one. */
    battle: v.object({
      party: v.array(
        v.object({
          slot: uint,
          hp: uint,
          maxHp: uint,
          mp: uint,
          /** Turn gauge, 0 to 255 (your turn). */
          atb: uint,
          /** The Limit can be used now. */
          limit: v.boolean(),
        }),
      ),
      enemies: v.array(
        v.object({
          /** 4 to 9. */
          slot: uint,
          /** Which of `types` it is. */
          type: uint,
          /** As shown by the game, so it drops when the number appears. */
          hp: uint,
          maxHp: uint,
        }),
      ),
      types: v.array(
        v.object({
          type: uint,
          name: v.optional(v.string()),
          level: uint,
          /** [element, what it does]: 0 kills it, 2 double damage, 4 half, 5 none, 6 heals it, 7 heals it fully. */
          elements: v.array(v.tuple([uint, uint])),
          /** [chance, item]: chance of 128 or more is a steal (minus 128), below is a drop. Out of 63. */
          loot: v.array(v.tuple([uint, uint])),
          /** Item it turns into with Morph. Missing when it cannot. */
          morph: v.optional(uint),
          /** Damage from behind, in eighths: 16 is double. */
          back: v.optional(uint),
        }),
      ),
    }),
    /** The boosters of FFNx, the game's graphics driver: what is on, whoever switched it, and what can be asked for now. */
    boosters: v.object({
      /** "waiting": FFNx has not started yet. "off": it is not there, or it is not the one we know. */
      state: v.picklist(["waiting", "ok", "off"]),
      /** How many times faster the game runs, 1 when it does not. */
      speed: v.optional(v.number()),
      on: v.array(v.picklist(switches)),
      /** The keys are missing while another window is in front of the game. */
      can: v.array(v.picklist(["speed", ...switches, ...keys])),
    }),
  },
  /** The game side knows exactly these, see boosters_do in game-src/boosters.c. The order of the fields counts. */
  commands: {
    speed: v.object({ times: v.picklist(SPEEDS) }),
    boost: v.object({ name: v.picklist(switches), on: v.boolean() }),
    /** Presses FFNx's own key once. "reset" goes back to the title screen and loses what was not saved. */
    press: v.object({ what: v.picklist(keys) }),
  },
});

export type Boosters = v.InferOutput<(typeof protocol)["topics"]["boosters"]>;
export type Switch = (typeof switches)[number];
export type Key = (typeof keys)[number];
