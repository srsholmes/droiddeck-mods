import { defineProtocol, v } from "@mods/kit";

/** Places are in the game's own units: x to the right, y up. The player is about 1.5 units tall. */
const area = v.pipe(v.number(), v.integer());

/**
 * How often the title screen has been reached. What came with another number than `place` has now is about the save
 * before this one: src/logic/save.ts. Missing: a game part before 0.1.2.
 */
const save = v.optional(v.pipe(v.number(), v.integer()));

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks and game-src/reader.c
 * all follow this file. A field that is missing is unknown; the game part never sends 0 or "" for that.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection, and again when one of these changes. */
    hello: v.object({
      /** Version of the game part. */
      exporter: v.string(),
      /** How far it got: 1 started, 2 found the window, 3 can read the game, 4 a save is being played. */
      stage: v.picklist([1, 2, 3, 4]),
      /** What this version of the game does not have or what kept failing: "topic: name". */
      off: v.array(v.string()),
      /** Three starts in a row ended within 20 seconds, so nothing is read. */
      brake: v.optional(v.boolean()),
      /** The game build, only when it is one the names and meanings were checked with. */
      game: v.optional(v.string()),
      /** Which build it is, known or not. */
      stamp: v.optional(v.string()),
      /** The longest time one reading has held the game up, in microseconds, and which one it was. */
      slowUs: v.optional(v.number()),
      slowWhat: v.optional(v.string()),
    }),
    /** Where Ori is. At most twice a second. */
    place: v.object({
      /** play: walking about. scene: cut scene or prologue. menu: title, race menu. loading: anything in between. */
      doing: v.picklist(["play", "scene", "menu", "loading"]),
      save,
      /** The game's number for the area, see src/data/areas.ts. Missing: not in an area, or unknown. */
      area: v.optional(area),
      x: v.optional(v.number()),
      y: v.optional(v.number()),
    }),
    /** The rooms of the current area, once per area. */
    outline: v.object({
      area,
      /** Corners of each room, x and y in turn, in tenths of a unit. */
      rooms: v.array(v.array(v.number())),
    }),
    /** Which rooms the game's own map has uncovered. */
    rooms: v.object({
      save,
      area,
      /** One digit per room, in the order of the outline: 0 hidden, 1 discovered, 2 visited. */
      seen: v.pipe(v.string(), v.regex(/^[012]*$/)),
    }),
    /** Every icon the game's map has for this area, also those the player has not found: src/logic/icons.ts decides. */
    icons: v.object({
      save,
      area,
      /**
       * [kind, x, y, flags]. Kinds: src/data/kinds.ts. Flags, added up: 1 taken or opened, 2 secret,
       * 4 revealed on the map by other means, 8 the game keeps track of 1, 16 hangs on a condition that is not read.
       */
      list: v.array(v.tuple([v.number(), v.number(), v.number(), v.number()])),
    }),
    /** What Ori carries. */
    ori: v.object({
      save,
      light: v.optional(v.number()),
      ore: v.optional(v.number()),
      keys: v.optional(v.number()),
      /** What is on X, Y and B: src/data/abilities.ts. 0: nothing. */
      buttons: v.optional(v.tuple([v.number(), v.number(), v.number()])),
      /** Shard slots Ori has. */
      slots: v.optional(v.number()),
      /** Shards worn, in slot order: [kind, level from 1]. Kinds: src/data/shards.ts. */
      shards: v.optional(v.array(v.tuple([v.number(), v.number()]))),
    }),
    /** Quests under way. */
    quests: v.object({
      save,
      list: v.array(
        v.object({
          /** The game's own English words. */
          name: v.string(),
          text: v.optional(v.string()),
          /** 0 main, 1 side, 2 rumour. */
          kind: v.picklist([0, 1, 2]),
          followed: v.optional(v.boolean()),
        }),
      ),
    }),
    /** Which picture files the game part has finished, see game-src/pictures.h. Missing topic: still at work. */
    pictures: v.object({
      /** ori-wotw-companion/art.bin */
      art: v.boolean(),
      /** ori-wotw-companion/map-<area>.bin */
      maps: v.array(area),
      /** Maps that could not be made. */
      failed: v.array(area),
    }),
  },
});
