import { defineProtocol, v } from "@mods/kit";

/*
 * Everything CTDS.exe tells the page. It sends what it read, nothing it worked out; names, chests and advice are
 * made on the page from the game's own tables (src/art/tables.ts).
 */
const step = v.picklist(["waiting", "ok", "failed"]);
const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** 0 Crono, 1 Marle, 2 Lucca, 3 Robo, 4 Frog, 5 Ayla, 6 Magus. */
const hero = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(6));
const element = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(255));

export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First line of a link. */
    hello: v.object({ exporter: v.string(), build: v.string() }),
    /** How far the reading got. The same lines are in CTDS/CTDS.log. */
    steps: v.object({
      attached: step,
      build: step,
      save: step,
      screen: step,
      battle: step,
      /** Why something failed, in words. */
      note: v.optional(v.string()),
      /** Reads and kilobytes a second, and the slowest read in ms. Missing for the first 10 seconds. */
      calls: v.optional(count),
      kb: v.optional(count),
      slowest: v.optional(count),
    }),
    /**
     * What is on the screen. "other": a cutscene or something this mod does not know.
     * "unsupported": another version of the game, nothing is read. "stopped": reading stopped for good.
     */
    scene: v.object({ at: v.picklist(["starting", "title", "field", "world", "battle", "menu", "other", "unsupported", "stopped"]) }),
    /** Missing until a save is loaded. */
    party: v.object({
      members: v.array(
        v.object({
          id: hero,
          /** As the player named them. Missing when unreadable. */
          name: v.optional(v.string()),
          /** One of the three in front. */
          front: v.boolean(),
          level: count,
          hp: count,
          maxHp: count,
          mp: count,
          maxMp: count,
          /** How many of the eight techs are learned; they come in a fixed order. */
          techs: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(8)),
          /** Tech points still missing for the next one, as the game's own menu shows. Missing when it isn't learned with points. */
          tp: v.optional(count),
        }),
      ),
    }),
    /** Only while a battle is on; "active: false" when it is over. */
    battle: v.object({
      active: v.boolean(),
      foes: v.array(
        v.object({
          /** 0 to 7, stays the same for the whole fight. */
          slot: count,
          /** Number in the game's monster table. */
          id: count,
          hp: count,
          maxHp: count,
          /** The game itself shows this enemy's HP (Sightscope). */
          shown: v.boolean(),
          /** Lightning, shadow, water, fire, as the game has them now: 4 normal, less is weaker, more resists, 0 no damage, 128 and up absorbs. */
          elements: v.tuple([element, element, element, element]),
        }),
      ),
      friends: v.array(v.object({ id: hero, hp: count, maxHp: count, mp: count, maxMp: count })),
    }),
    /** Number of the room. Missing on the world map, where the game's own value is old. */
    place: v.object({ room: v.optional(count) }),
    /** The game's story counter (0 to 255) and its 511 bytes of flags as hex. Flag byte n (from 0) is at 2 * n. */
    save: v.object({ story: count, flags: v.pipe(v.string(), v.regex(/^[0-9a-f]{1022}$/)) }),
    /** Which of the cache files are complete. */
    art: v.object({ state: v.picklist(["waiting", "copying", "ready", "failed"]), ready: v.array(v.string()) }),
  },
});
