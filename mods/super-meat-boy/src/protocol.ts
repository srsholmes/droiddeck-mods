import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
/** The game's own numbers. chapter: 1 The Forest, 2 The Hospital, 3 The Salt Factory, 4 Hell, 5 Rapture, 6 The End, 7 The Cotton Alley. */
const place = {
  chapter: v.number(),
  /** 0 light world, 1 dark world, 2 to 5 the chapter's four warp zones, 6 its glitch level. */
  world: v.number(),
  /** From 0; 99 is the boss, 98 on the level select the pad of the glitch level. */
  level: v.number(),
};

/**
 * Everything the helper sends (game-src/game.c), and the only definition of it. Times are seconds as the game keeps
 * them. A field that is unknown is left out.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      /** Version of the helper. */
      exporter: v.string(),
      /** Version of the running game. Missing until it is known to be one the helper can read. */
      game: v.optional(v.string()),
    }),
    /** What worked so far, for Setup. */
    steps: v.object({
      attached: step,
      /** The running program is the known build. */
      build: step,
      /** The table of the player's levels looks right. */
      progress: step,
      note: v.optional(v.string()),
      /** Cost of the reading: reads and KB a second, slowest read in ms. Missing until measured. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    /**
     * starting: no game, or it runs and is left alone for some seconds. menu: title, main menu. chapters: the chapter
     * select. levels: a chapter's level select, the character select too. playing, paused: in a level. finished: Bandage
     * Girl is reached, up to the next attempt. unsupported: another build. stopped: gave up; steps.note says why.
     */
    status: v.object({ stage: v.picklist(["starting", "menu", "chapters", "levels", "playing", "paused", "finished", "unsupported", "stopped"]) }),
    /** Where the player is, or on the level select the pad picked there. {"active": false} on the menus. */
    place: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        ...place,
        /** Deaths and seconds since the player came into this level. Missing on the level select; deaths also when the number makes no sense. */
        deaths: v.optional(v.number()),
        seconds: v.optional(v.number()),
      }),
    ]),
    /** The attempt that just reached the end. Forgotten with {"active": false} when the next one starts. */
    result: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        ...place,
        time: v.number(),
        /** The best time before this attempt. Missing when there was none, or when it is not known, as for a boss. */
        before: v.optional(v.number()),
        /** The save says that the level was not beaten before. */
        first: v.optional(v.boolean()),
        /** Its bandage was got for the first time. */
        bandage: v.optional(v.boolean()),
      }),
    ]),
    /** The player's save, as the game has it in memory. Sent whole when something changed. */
    progress: v.object({
      deaths: v.number(),
      /** Bit n: chapter n + 1 is open. */
      open: v.number(),
      /** Chapters 1 to 7 in order. flags: 4 boss beaten, 8 dark boss beaten, 32 glitch level beaten. warps: warp zones found. */
      chapters: v.array(v.object({ light: v.number(), dark: v.number(), bandages: v.number(), warpLevels: v.number(), warps: v.number(), flags: v.number() })),
      /**
       * Only levels where something was done: [record, flags, time]. The record's number is the game's `id` of the level, see
       * logic/levels.ts. flags: 1 bandage got, 2 beaten, 8 warp zone found in it. No time: not beaten.
       */
      levels: v.array(v.union([v.tuple([v.number(), v.number(), v.number()]), v.tuple([v.number(), v.number()])])),
    }),
  },
});
