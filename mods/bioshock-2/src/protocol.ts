import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
/** Something with a name and a text of the game's own, in the player's language. */
const thing = {
  /** Its name in the game's files, which is also the name of its picture: "Rivet_Ammo". */
  id: v.string(),
  name: v.optional(v.string()),
  text: v.optional(v.string()),
};

/**
 * Everything the game side sends, and the only definition of it: the page's types, the fixture checks and game-src/game.c
 * all follow this file. Texts are the game's own and may hold its marks for keys and line ends; src/logic/words.ts takes
 * them out. A field is left out when it is unknown.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the game side, the same as in companion.json. */
      exporter: v.string(),
      /** Which build of the game. Missing until it is recognised. */
      game: v.optional(v.string()),
    }),
    /** What works so far, in this order, for the Setup screen. */
    steps: v.object({
      /** The game runs and can be read. */
      attached: step,
      /** It is the build this mod knows. */
      build: step,
      /** The game's own list of fields says the same as the mod about the player. */
      layout: step,
      player: step,
      goals: step,
      place: step,
      weapons: step,
      genes: step,
      /** Reads and KB a second, and the slowest read in ms, over the last ten seconds. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
      /** Why something failed. */
      note: v.optional(v.string()),
    }),
    /** loading: the player was there a moment ago; the other topics stay. other: not the main story.
     * menu: nobody was played for half a minute, or the menu's own level is open. */
    status: v.object({ stage: v.picklist(["starting", "menu", "loading", "playing", "other", "unsupported", "stopped"]) }),
    /** At most twice a second. */
    vitals: v.object({
      /** Rounded up, so that 0 means dead. */
      health: v.optional(v.number()),
      maxHealth: v.optional(v.number()),
      eve: v.optional(v.number()),
      maxEve: v.optional(v.number()),
      dollars: v.optional(v.number()),
      adam: v.optional(v.number()),
    }),
    /** What heals. Apart from vitals because it is counted less often. */
    kits: v.object({ firstAid: v.number(), eve: v.number() }),
    goals: v.object({
      /** In the game's order, each followed by its parts. Never one that the game still hides. */
      list: v.array(
        v.object({
          /** 0 for a goal, 1 for a part of it, and so on. */
          depth: v.number(),
          name: v.string(),
          text: v.optional(v.string()),
          /** The game's own hint for it, or the first one while the story has named none. Behind the Hints switch. */
          hint: v.optional(v.string()),
          /** The one the game points its arrow at. */
          current: v.boolean(),
          done: v.boolean(),
          /** So many of so many. Missing when the game counts nothing. */
          n: v.optional(v.number()),
          of: v.optional(v.number()),
        }),
      ),
    }),
    place: v.object({
      /** "Adonis Luxury Resort". */
      title: v.optional(v.string()),
      /** The level's file without its ending: "Prelude-2". The page finds the map by it. */
      level: v.string(),
      /** The part of the map the player is in, by its name in the map's file. Missing outside of all of them. */
      room: v.optional(v.string()),
      /** Only the parts where the player has been, the current one too. */
      seen: v.array(v.object({ id: v.string(), floor: v.number() })),
      /** How many parts the level has. Behind the Hints switch. */
      of: v.number(),
    }),
    weapons: v.object({
      /** The id of the weapon in the hand. Missing when it is none of the list. */
      held: v.optional(v.string()),
      list: v.array(
        v.object({
          id: v.string(),
          name: v.optional(v.string()),
          /** Its place in the game's own weapon wheel. */
          slot: v.number(),
          /** What is loaded now. Missing for one that needs nothing. */
          loaded: v.optional(v.number()),
          /** Every kind the weapon takes, also those never found (n is 0): the page must not name these. */
          ammo: v.array(
            v.object({
              ...thing,
              /** All there is, the loaded ones too. */
              n: v.number(),
              /** It is the kind that is loaded. */
              on: v.boolean(),
            }),
          ),
          /** Those that were bought. */
          upgrades: v.array(v.object({ name: v.string(), text: v.optional(v.string()) })),
        }),
      ),
    }),
    genes: v.object({
      /** Open slots. */
      plasmidSlots: v.number(),
      tonicSlots: v.number(),
      /** All that the player owns. Those worn first, in the order of their slots. */
      list: v.array(
        v.object({
          ...thing,
          kind: v.optional(v.picklist(["plasmid", "tonic"])),
          worn: v.boolean(),
          /** What it does at its present level, when the game says it apart. */
          effect: v.optional(v.string()),
        }),
      ),
    }),
  },
});
