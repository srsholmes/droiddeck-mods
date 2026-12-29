import { defineProtocol, v } from "@mods/kit";

/** A weapon, passive or result: the game's own number for it. Only good within one session; its meaning is in `items`. */
const id = v.pipe(v.number(), v.integer(), v.minValue(0));
const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** [what, level], in the order the game holds them. */
const held = v.array(v.tuple([id, count]));

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and game-src/reader.c all follow this file. A field that is unknown is left out; never 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection, and again when something in it changes. */
    hello: v.object({
      /** Version of the game part. */
      mod: v.string(),
      /** 1 started, 2 window found, 3 the game's code found and readable, 4 a run is on. */
      stage: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(4)),
      /** What this version of the game does not have, or what kept failing: "topic: name". */
      off: v.array(v.string()),
      /** Three starts in a row ended early, so nothing is read. */
      brake: v.optional(v.boolean()),
      /** The game build this was checked with. Missing: a build nobody has checked. */
      game: v.optional(v.string()),
      /** Which build it is, known or not. */
      stamp: v.optional(v.string()),
      /** Longest time one read took on the game's thread, in millionths of a second. */
      slowUs: v.optional(v.number()),
    }),

    /** Twice a second while it changes. */
    run: v.object({
      on: v.boolean(),
      /** The game's number of the stage, to match with `chests`. */
      stage: v.optional(count),
      /** Name of the stage in English. */
      name: v.optional(v.string()),
      /** Seconds survived, whole. */
      time: v.optional(count),
      /** The minute the stage is in. Follows `time`, except in modes that change the clock; 0 in the first minute of each round of an endless run. */
      minute: v.optional(count),
      /** Endless mode only: after how many minutes the stage's plan starts again, and how often it has. */
      cycle: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
      cycles: v.optional(count),
      level: v.optional(count),
      gold: v.optional(count),
      kills: v.optional(count),
    }),

    /** What player one holds. */
    build: v.object({
      weapons: held,
      passives: held,
      /** How many fit, bonuses included. Items found on the ground can go beyond it. */
      weaponSlots: v.optional(count),
      passiveSlots: v.optional(count),
    }),

    /** The level-up screen. Cards in the game's order. */
    offer: v.object({
      open: v.boolean(),
      cards: v.optional(
        v.array(
          v.variant("kind", [
            /** A weapon or passive, new or one level more. */
            v.object({ kind: v.literal("gear"), id }),
            /** One more bonus for a weapon that is already at its last level. */
            v.object({ kind: v.literal("limit"), id: v.optional(id) }),
            /** Gold, roast chicken and the like. */
            v.object({ kind: v.literal("item"), name: v.optional(v.string()) }),
          ]),
        ),
      ),
    }),

    /** Lists the game keeps for this run. A list that cannot be read is missing. */
    pool: v.object({
      /** Results whose weapon has reached the level for it. A chest looks here first. */
      primed: v.optional(v.array(id)),
      /** Banished or sealed: will not be offered in this run. */
      banished: v.optional(v.array(id)),
      /** Everything this run's level-ups could offer so far. Missing until the first one. */
      offered: v.optional(v.array(id)),
      /** In the player's collection, so no secret any more. */
      collected: v.optional(v.array(id)),
    }),

    /** Every weapon, passive and result of the game and its installed DLC. Once per run. */
    items: v.object({
      list: v.array(
        v.object({
          id,
          /** English name, as in the game's own table. */
          name: v.optional(v.string()),
          /** Name of its icon in the game's icon sheet. */
          art: v.optional(v.string()),
          /** How many levels it has. */
          levels: v.pipe(v.number(), v.integer(), v.minValue(1)),
          passive: v.optional(v.literal(true)),
          /** Comes from an evolution. */
          evolved: v.optional(v.literal(true)),
          /** Never offered at a level-up: it lies somewhere in the stage. */
          found: v.optional(v.literal(true)),
          /** The game keeps it out of its own lists. */
          hidden: v.optional(v.literal(true)),
          /** The game decides about this one with a rule of its own. */
          special: v.optional(v.literal(true)),
          /** Reaching the last level makes this result possible. */
          into: v.optional(id),
          /** For results: must be held (`from` is used up by it), and `max` at its last level. */
          from: v.optional(v.array(id)),
          req: v.optional(v.array(id)),
          max: v.optional(v.array(id)),
        }),
      ),
    }),

    /** What the stage has planned, minute by minute. Once per run. */
    chests: v.object({
      stage: count,
      minutes: v.array(
        v.object({
          at: count,
          bosses: v.optional(count),
          /** Its boss drops a chest: true when that chest can evolve a weapon. Missing: no chest. */
          evolves: v.optional(v.boolean()),
          /** Per cent: how likely the boss carries that chest, before luck. From 100 on it is certain. */
          chance: v.optional(count),
          /** The game's words for what else happens: "BAT_SWARM", "FLOWER_WALL". */
          events: v.optional(v.array(v.string())),
        }),
      ),
    }),
  },
});
