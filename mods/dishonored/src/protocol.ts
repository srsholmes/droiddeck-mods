import { defineProtocol, v } from "@mods/kit";

const count = v.object({
  /** How many so far. */
  n: v.number(),
  /** How many this mission holds. Missing when the game does not say. Behind the Hints switch. */
  of: v.optional(v.number()),
});
const task = v.object({
  text: v.string(),
  state: v.picklist(["active", "done", "failed"]),
  optional: v.boolean(),
  /** The game's own progress line, such as "2/3". */
  status: v.optional(v.string()),
});
const step = v.picklist(["waiting", "ok", "failed"]);

/**
 * Everything the game side sends, and the only definition of it: the page's types, the fixture checks and game-src/game.c
 * all follow this file. Texts are the game's own, in the player's language. A field is left out when it is unknown.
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
      /** Corvo was found. */
      player: step,
      mission: step,
      powers: step,
      gear: step,
      charms: step,
      /** Reads and KB a second, and the slowest read in ms, over the last ten seconds. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
      /** Why something failed. */
      note: v.optional(v.string()),
    }),
    /** loading: Corvo was there a moment ago; the other topics stay. other: someone else than Corvo is played.
     * menu: nobody was played for half a minute, or the menu's own map is open: the menu, or a very long loading screen. */
    status: v.object({ stage: v.picklist(["starting", "menu", "loading", "playing", "other", "unsupported", "stopped"]) }),
    mission: v.object({
      /** 0 to 8 for Corvo's missions, 9 for the Dunwall City Trials, -1 for the prologue, -2 for the end. */
      number: v.optional(v.number()),
      name: v.optional(v.string()),
      /** The map that is played, by its name in the game's files: "L_Tower_P". The prologue has no name, but its map has. */
      map: v.optional(v.string()),
      /** What the journal calls the current chapter. */
      chapter: v.optional(v.string()),
      /** Its picture in UI_Mission_Large.upk: "MissionsScreen_Prison_Large". */
      image: v.optional(v.string()),
      /** Only those the game itself shows by now. */
      goals: v.array(v.object({ text: v.string(), state: v.picklist(["active", "done", "failed"]), optional: v.boolean(), tasks: v.array(task) })),
    }),
    /** At most twice a second. */
    vitals: v.object({
      /** Swords are out and someone is after the player. */
      fighting: v.boolean(),
      health: v.optional(v.number()),
      maxHealth: v.optional(v.number()),
      /** Missing before the player has any. */
      mana: v.optional(v.number()),
      maxMana: v.optional(v.number()),
      healthElixirs: v.optional(v.number()),
      manaElixirs: v.optional(v.number()),
    }),
    powers: v.object({
      list: v.array(
        v.object({
          /** As in the game's text file RPG.int: "Blink", "DevouringSwarm", "Celerity" (Agility). */
          id: v.string(),
          /** 0 not learnt, 1 or 2. */
          level: v.number(),
          /** true: cast with mana. false: always on. */
          active: v.boolean(),
          /** Mana for one use. Missing when it costs none. */
          mana: v.optional(v.number()),
          /** Runes for the next level. Missing at the highest. */
          cost: v.optional(v.number()),
        }),
      ),
    }),
    gear: v.object({
      /** Missing when the game does not say what money is. 0 means none. */
      coins: v.optional(v.number()),
      runes: v.optional(v.number()),
      /** Only kinds the player has or has room for. */
      ammo: v.array(v.object({ id: v.string(), n: v.number(), of: v.optional(v.number()) })),
      things: v.array(
        v.object({
          kind: v.picklist(["mission", "resource", "gadget", "blueprint"]),
          n: v.number(),
          name: v.string(),
          text: v.optional(v.string()),
          /** Its picture in UI_ItemIcons_Large.upk, without "_Large". */
          icon: v.optional(v.string()),
        }),
      ),
      /** What Piero built. */
      upgrades: v.array(v.object({ name: v.string(), text: v.optional(v.string()), icon: v.optional(v.string()) })),
      keys: v.array(v.object({ name: v.string(), text: v.optional(v.string()) })),
    }),
    charms: v.object({ own: v.array(v.object({ name: v.string(), text: v.optional(v.string()), worn: v.boolean() })) }),
    /** The mission's counts, as its end screen shows them. Each is missing until the game counts it. */
    counts: v.object({
      hostiles: v.optional(count),
      civilians: v.optional(count),
      alarms: v.optional(count),
      /** Dead or unconscious bodies that were found. */
      bodies: v.optional(count),
      coins: v.optional(count),
      runes: v.optional(count),
      charms: v.optional(count),
      shrines: v.optional(count),
      paintings: v.optional(count),
    }),
  },
});
