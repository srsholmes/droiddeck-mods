import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
const place = { x: v.number(), y: v.number() };

/**
 * Everything the helper sends (game-src/game.c), and the only definition of it. Places are in pixels of the act, from its
 * upper left corner. A field that is unknown is left out.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      /** Version of the helper. */
      exporter: v.string(),
      /** Version of the running game. Missing until it is known to be the one the helper can read. */
      game: v.optional(v.string()),
      /** Number of SMDS/art.bin, the game's letters and icons. Missing when it could not be made. */
      art: v.optional(v.number()),
    }),
    /** What worked so far, for Setup. */
    steps: v.object({
      attached: step,
      /** The running program is the known build. */
      build: step,
      /** Data.rsdk, where the acts are. */
      files: step,
      /** The scene and the player in memory are what Data.rsdk says and what a player can be. */
      scene: step,
      save: step,
      note: v.optional(v.string()),
      /** Cost of the reading: reads and KB a second, slowest read in ms. Missing until measured. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    /**
     * starting: no game, or it runs and is left alone for some seconds. menu: logos, title, menus. act: in an act, paused too.
     * special: a special stage. bonus: blue spheres or pinball. other: a cutscene, an extra. unsupported: another build.
     * stopped: gave up; steps.note says why.
     */
    status: v.object({ stage: v.picklist(["starting", "menu", "act", "special", "bonus", "other", "unsupported", "stopped"]) }),
    /** The act, sent once when it starts. */
    act: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** Counts the acts of this game start. `marks` and `at` with another number belong to another act. */
        visit: v.number(),
        /** Names the act for what the page remembers: "GHZ-1", "GHZ-1-encore". */
        key: v.string(),
        /** Without the word Zone. */
        zone: v.string(),
        /** "1", also "2M" or "1K". Missing for a zone without acts. */
        act: v.optional(v.string()),
        encore: v.boolean(),
        /** Size, and what stands where in this mode. All missing when the act's files could not be read. */
        width: v.optional(v.number()),
        height: v.optional(v.number()),
        /** Giant rings, the way to the special stages. Their ids are unique in an act. */
        rings: v.optional(v.array(v.object({ id: v.number(), ...place }))),
        posts: v.optional(v.array(v.object({ id: v.number(), ...place }))),
        goals: v.optional(v.array(v.object(place))),
        /** Number of SMDS/act.bin, the act's own files. Missing when it could not be made: then there is no picture. */
        file: v.optional(v.number()),
      }),
    ]),
    /** What became of them. Looked at once a second. */
    marks: v.object({
      visit: v.number(),
      /** Ids of the giant rings that are used up. Missing when not every ring was found in memory. */
      used: v.optional(v.array(v.number())),
      /** The game has closed all of them without one being used, as in Time Attack and competitions. Then there is no `used`, and `save` and the extra lives mean nothing. Not told in the few acts without such rings. */
      closed: v.optional(v.literal(true)),
      /** Places [x, y] of the star posts that were passed. */
      passed: v.array(v.tuple([v.number(), v.number()])),
    }),
    /** The first player. Missing until there is one in this act. */
    player: v.object({
      /** 1 Sonic, 2 Tails, 4 Knuckles, 8 Mighty, 16 Ray. */
      who: v.number(),
      rings: v.number(),
      /** Missing in Encore Mode, which has none. */
      lives: v.optional(v.number()),
      /** Rings and points still needed for an extra life. Missing in Encore Mode, and rings when there is none left to win. */
      ringsToLife: v.optional(v.number()),
      pointsToLife: v.optional(v.number()),
    }),
    /** The save that is played. Missing until it was found in memory. */
    save: v.object({
      /** The Chaos Emeralds the player has, 0 to 6 in the order of the game's own screens. */
      emeralds: v.array(v.number()),
      continues: v.number(),
    }),
    /** Where the player is: while moving up to five times a second, all others at most twice. vx, vy: pixels a second. */
    at: v.object({ visit: v.number(), ...place, vx: v.number(), vy: v.number() }),
  },
});
