import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
/** A count; the helper leaves it out when it is none. */
const count = v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)));
/** The number in a level's name: 101 to 135, 201 to 229, 301 to 337. The first digit is the game. */
const level = v.pipe(v.number(), v.integer(), v.minValue(101), v.maxValue(399));
const game = v.picklist([1, 2, 3]);

/**
 * Everything the helper (game-src/game.c) sends, and the only definition of it. The save lists only what was collected,
 * so the helper does too; how much there is in a level is in src/data/levels.ts.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      /** Version of the helper. */
      exporter: v.string(),
      /** Shop and build stamp. Missing until the game was recognised. */
      game: v.optional(v.string()),
    }),
    /** What works, in the order it has to. */
    steps: v.object({
      attached: step,
      build: step,
      /** the engine's table of names */
      names: step,
      /** the game's state and the level */
      game: step,
      save: step,
      /** What went wrong, in words. */
      note: v.optional(v.string()),
      /** The cost of reading, in half a second at most: reads, KB, and the slowest look in ms. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    /** "loading": between two levels; what was sent before still counts. */
    status: v.object({
      stage: v.picklist(["starting", "menu", "loading", "playing", "unsupported", "stopped"]),
    }),
    /** Where the player is. Not active at the main menu. */
    place: v.variant("active", [v.object({ active: v.literal(false) }), v.object({ active: v.literal(true), id: level })]),
    /** What was collected in every level of this save that was ever entered. */
    levels: v.object({
      game,
      /** So far only some of them were read, the one that is played first. */
      partial: v.optional(v.boolean()),
      list: v.array(
        v.object({
          id: level,
          /** What they are worth, as the game counts them. In flight levels they are not listed: see prizes. */
          gems: v.pipe(v.number(), v.integer(), v.minValue(0)),
          dragons: count,
          eggs: count,
          orbs: count,
          talismans: count,
          /** Of a flight level's five. */
          prizes: count,
        }),
      ),
    }),
    /** More about the level that is played. */
    here: v.object({
      id: level,
      /** Names of the dragons freed here, or of who came out of the eggs (game 3). In the order of the save. */
      names: v.array(v.string()),
      /** Best time of a flight level, in seconds. */
      best: v.optional(v.number()),
    }),
    save: v.object({
      game,
      /**
       * "reading": another save may be played now, so what was sent before must not be shown.
       * "unknown": more than one save of this game is in use and the game does not say which one is played.
       */
      state: v.picklist(["reading", "unknown", "known"]),
      /** 1 to 3 */
      slot: v.optional(v.number()),
      lives: v.optional(v.number()),
      skillPoints: v.optional(v.number()),
    }),
  },
});
