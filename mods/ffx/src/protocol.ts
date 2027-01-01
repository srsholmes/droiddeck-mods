import { defineProtocol, v } from "@mods/kit";

/**
 * Everything FFXDS.exe sends (game-src/game.c), and the only definition of it. A field that is not
 * known is left out; it is never 0 or "". Every message is the full state of its topic.
 */

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const element = v.picklist(["fire", "ice", "thunder", "water", "holy"]);
const status = v.picklist([
  "ko",
  "zombie",
  "petrify",
  "poison",
  "powerBreak",
  "magicBreak",
  "armorBreak",
  "mentalBreak",
  "confuse",
  "berserk",
  "provoke",
  "threaten",
  "sleep",
  "silence",
  "darkness",
  "shell",
  "protect",
  "reflect",
  "nulTide",
  "nulBlaze",
  "nulShock",
  "nulFrost",
  "regen",
  "haste",
  "slow",
]);
/** "waiting": not reached yet. "failed": tried and could not. */
const step = v.picklist(["waiting", "ok", "failed"]);
/** 0 Tidus, Yuna, Auron, Kimahri, Wakka, Lulu, Rikku, 7 Seymour, then the aeons from 8 Valefor to 17 Mindy. */
const partySlot = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(17));
const enemySlot = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(7));

/** The switches of the Boost page. "everyone" is ours, the others are the game's own; game-src/boost.c has them all. */
export const SWITCHES = [
  "auto",
  "charge",
  "albhed",
  "stop",
  "safe",
  "sensor",
  "overdrive",
  "critical",
  "rare",
  "ap",
  "gil",
  "foes",
  "foesSafe",
  "camera",
  "everyone",
] as const;
export const SPEEDS = [1, 2, 4] as const;
export const FIGHTS = ["none", "normal", "often"] as const;
export const DAMAGE = ["usual", "1", "10000", "99999"] as const;

const area = {
  /** The game's room number, the key of src/data/rooms.ts. */
  room: count,
  /** How far the story is, the game's own counter. */
  story: count,
  /** The area's name in the game's language. Missing while the game has none, as just after loading. */
  area: v.optional(v.string()),
};

export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. build: the one build of FFX.exe this helper knows. */
    hello: v.object({ exporter: v.string(), build: v.string() }),
    /** How far the first test got; drawn on the Link page and written to FFXDS.log too. */
    steps: v.object({
      /** FFX.exe was found and opened for reading. */
      attached: step,
      /** It is the build whose addresses we know. Nothing is read when it is not. */
      build: step,
      /** The party, bag and names were read. */
      save: step,
      /** A battle was read twice the same way. "failed" lasts until it can be read again or the battle ends; topic battle then says active false. */
      battle: step,
      /** An area's paths were read. */
      map: step,
      /** Reads a second, KB a second and the slowest read in ms, over the last 10 seconds. */
      calls: v.optional(count),
      kb: v.optional(count),
      slowest: v.optional(count),
      /** Why the failed steps failed, or why the reading stopped, in plain words. */
      note: v.optional(v.string()),
    }),
    /** Where the game is. "starting": FFX.exe is up and is left alone for 10 seconds. "stopped": reading was given up; steps.note says why. */
    scene: v.variant("at", [
      v.object({ at: v.picklist(["launcher", "starting", "title", "x2", "unsupported", "stopped"]) }),
      v.object({ at: v.picklist(["field", "battle", "menu"]), ...area }),
    ]),
    /** The pieces of the player's own archives copied to FFXDS/cache/<name>.bin. A file may be read only once it is listed in ready. */
    art: v.object({ state: v.picklist(["waiting", "copying", "ready", "failed"]), ready: v.array(v.string()) }),
    /** Everyone travelling with you, the first three in front. At most once a second. */
    party: v.object({
      /** A bit per Al Bhed Primer found, I first. */
      primers: count,
      members: v.array(
        v.object({
          slot: partySlot,
          name: v.optional(v.string()),
          front: v.boolean(),
          hp: count,
          maxHp: count,
          mp: count,
          maxMp: count,
          /** Spells with an element this character has learned: rows of the game's command table, see src/data/spells.ts. */
          spells: v.array(count),
        }),
      ),
    }),
    /** The area's paths, once an area. ready false: being read or loaded; with none true the game has no map here. */
    map: v.variant("ready", [
      v.object({ ready: v.literal(false), room: count, none: v.optional(v.literal(true)) }),
      v.object({
        ready: v.literal(true),
        room: count,
        /** Radians. The screen's right and up are the field's x and z, turned by this. */
        angle: v.number(),
        /** x, z, x, z ... in the field's units. */
        points: v.array(v.number()),
        /** Three point numbers a triangle. */
        triangles: v.array(count),
        /** Only in areas the game fills in as you walk: the corner (smallest x, largest z) of topic seen's squares. */
        fog: v.optional(v.tuple([v.number(), v.number()])),
      }),
    ]),
    /** What stands on the map now, at most twice a second. */
    here: v.object({
      /** The room it is about, here and in seen and chests: the page drops what belongs to another. */
      room: count,
      marks: v.array(
        v.object({
          /** "goal": where the story goes next, as the game marks it. "exit": a way out, with its line. "spot": something to use, a pink X in the game. "other": the game marks it, meaning unknown; not drawn. */
          kind: v.picklist(["you", "goal", "save", "exit", "spot", "other"]),
          x: v.number(),
          z: v.number(),
          /** Only "you": radians from the field's x towards its z. */
          face: v.optional(v.number()),
          /** Only "you": the character you walk as. Missing when the area's script does not say. */
          who: v.optional(partySlot),
          line: v.optional(v.tuple([v.number(), v.number(), v.number(), v.number()])),
        }),
      ),
    }),
    /** 64 x 64 squares of 40 units, a bit each (lowest first), set when you have been near. */
    seen: v.object({ room: count, bits: v.pipe(v.string(), v.regex(/^[0-9a-f]{1024}$/)) }),
    /** The area's treasures that can be tracked. About 65 in the game can't, most of them rewards, so this is never "all of them". */
    chests: v.object({
      room: count,
      list: v.array(
        v.object({
          /** "person": somebody who has something for you. */
          kind: v.picklist(["chest", "person"]),
          x: v.number(),
          z: v.number(),
          /** Rows of the game's treasure table, up to twelve at one place. oneOf: it can be something else than `id`; the save only says that it was taken. */
          holds: v.array(v.object({ id: count, got: v.boolean(), oneOf: v.optional(v.literal(true)) })),
        }),
      ),
    }),
    battle: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** Those in the fight now, an aeon included. */
        party: v.array(
          v.object({
            slot: partySlot,
            name: v.optional(v.string()),
            hp: count,
            maxHp: count,
            mp: count,
            /** Only an aeon's, as in topic party, which has the others'. */
            spells: v.optional(v.array(count)),
            status: v.array(status),
          }),
        ),
        /** Also those still coming in at the start, once the turn list has them. */
        enemies: v.array(
          v.object({
            slot: enemySlot,
            name: v.optional(v.string()),
            hp: count,
            maxHp: count,
            absorbs: v.array(element),
            immune: v.array(element),
            resists: v.array(element),
            weak: v.array(element),
            /** How the game's turn list marks it: 0 "mon", 1 "Boss", 2 another that is counted, 3 one that is not. */
            group: v.optional(v.picklist([0, 1, 2, 3])),
            /** Its number in that group, 0 for "A". */
            letter: v.optional(count),
            /** Scan was cast on it. */
            scanned: v.boolean(),
            status: v.array(status),
          }),
        ),
        /** Someone in the fight has Sensor on their weapon. */
        sensor: v.boolean(),
        /** The turn list shows what the highlighted command would do to it. */
        preview: v.boolean(),
        /** The game's own turn list, the one acting now first, at most 12. */
        turns: v.array(v.variant("side", [v.object({ side: v.literal("party"), slot: partySlot }), v.object({ side: v.literal("enemy"), slot: enemySlot })])),
        /** The enemy under the target cursor, while one is being chosen. */
        aim: v.optional(enemySlot),
      }),
    ]),
    /** What is on now, read from the game, whoever switched it. Missing until a save is loaded; at the title it stays as last told. */
    boosters: v.object({
      /** Missing when the game holds something else, here and in fights. */
      speed: v.optional(v.picklist(SPEEDS)),
      /** Random fights; "often" counts a step as ten. */
      fights: v.optional(v.picklist(FIGHTS)),
      /** What a hit takes. */
      deal: v.picklist(DAMAGE),
      on: v.array(v.picklist(SWITCHES)),
    }),
    /** How the game is started next time: through the launcher, or straight away. */
    start: v.object({ launcher: v.boolean() }),
    /** The 60 fps mod, for the next start. "starting": a game is starting with it, or the last one never got going. "gave-up": such a start was noticed and the mod left out; it stays out until it is turned on again. */
    smooth: v.object({ is: v.picklist(["off", "on", "starting", "gave-up"]) }),
  },
  /** The game side knows exactly these, see boost_do in game-src/boost.c, start_do and smooth_do in game.c. The order of the fields counts. */
  commands: {
    speed: v.object({ times: v.picklist(SPEEDS) }),
    fights: v.object({ mode: v.picklist(FIGHTS) }),
    deal: v.object({ damage: v.picklist(DAMAGE) }),
    boost: v.object({ name: v.picklist(SWITCHES), on: v.boolean() }),
    start: v.object({ launcher: v.boolean() }),
    smooth: v.object({ on: v.boolean() }),
  },
});

export type Boosters = v.InferOutput<(typeof protocol)["topics"]["boosters"]>;
export type Element = v.InferOutput<typeof element>;
