import { defineProtocol, v } from "@mods/kit";

/** The game's own name for an area, such as "sunkenGlades". */
const area = v.string();
const whole = v.pipe(v.number(), v.integer());

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks and game-src/plugin
 * all follow this file. A field that is missing is unknown; the game side never sends 0 or "" for that.
 * Places are in tenths of the game's own unit: x to the right, y up. Ori is about 15 tall.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the game side. */
      exporter: v.string(),
      /** The game build, only when it is the one this was made with. */
      game: v.optional(v.string()),
      /** Which build it is, known or not. */
      stamp: v.optional(v.string()),
    }),
    /** How far the game side got. */
    status: v.object({
      stage: v.picklist(["starting", "menu", "playing", "stopped"]),
      /** What kept failing and is not read any more. */
      off: v.array(v.string()),
      /** The longest time one reading held the game up, in milliseconds rounded up, and which one it was. */
      slowMs: v.optional(whole),
      slowWhat: v.optional(v.string()),
      /** The last thing that went wrong. */
      error: v.optional(v.string()),
    }),
    /** Where Ori is. At most twice a second. */
    place: v.object({
      /** play: walking about, also with a menu open. scene: prologue and scenes without Ori. */
      doing: v.picklist(["title", "loading", "scene", "play"]),
      /** Missing: not in an area of the game's map. */
      area: v.optional(area),
      x: v.optional(whole),
      y: v.optional(whole),
      /** Where the soul link is. Missing: there is none. */
      soulX: v.optional(whole),
      soulY: v.optional(whole),
    }),
    /** The game's whole map, once per start of the game. */
    world: v.object({
      areas: v.array(
        v.object({
          id: area,
          /** As the game shows it, in the player's language. */
          name: v.optional(v.string()),
          /** Left, bottom, right, top of the painted map. */
          box: v.tuple([whole, whole, whole, whole]),
          /** Corners of each room, x and y in turn. */
          rooms: v.array(v.array(whole)),
        }),
      ),
    }),
    /** What the game's own map has uncovered. */
    seen: v.object({
      areas: v.array(
        v.object({
          id: area,
          /** One digit per room, in the order of `world`: 0 hidden, 1 on the map, 2 visited. */
          rooms: v.pipe(v.string(), v.regex(/^[012]*$/)),
          /** The game's own percentage for the area. */
          done: v.optional(whole),
          /** The game leaves this area off its map for now. */
          shut: v.optional(v.boolean()),
        }),
      ),
    }),
    /** Every icon the game's map has, also those the player has not found: the page hides them until asked. */
    icons: v.object({
      areas: v.array(
        v.object({
          id: area,
          /** [kind, x, y, flags]. Kinds: src/data/kinds.ts. Flags, added up: 1 taken, 2 the game's own map shows it now. */
          list: v.array(v.tuple([whole, whole, whole, whole])),
        }),
      ),
    }),
    /** What the game's map says about where the story goes on, in the game's words. */
    goal: v.object({
      text: v.optional(v.string()),
      /** [x, y] of each marker the game puts on its map. */
      at: v.array(v.tuple([whole, whole])),
    }),
    /** The numbers of the game's own screens. */
    ori: v.object({
      /** In quarters of a health cell. */
      health: v.optional(whole),
      maxHealth: v.optional(whole),
      /** In tenths of an energy cell. */
      energy: v.optional(whole),
      maxEnergy: v.optional(whole),
      keystones: v.optional(whole),
      mapstones: v.optional(whole),
      /** Ability points to spend, and ability cells found. */
      points: v.optional(whole),
      cells: v.optional(whole),
      level: v.optional(whole),
      /** Experience in this level, and how much the level takes. */
      xp: v.optional(whole),
      xpNext: v.optional(whole),
      deaths: v.optional(whole),
      minutes: v.optional(whole),
      /** The game's completion percentage. */
      done: v.optional(whole),
      hard: v.optional(v.boolean()),
    }),
    /** What Ori has learned or found. */
    have: v.object({
      /** Numbers of the game's abilities, from the skill tree and from ancestral trees. */
      abilities: v.array(whole),
      /** Abilities from ancestral trees Ori has, as the inventory shows them. */
      moves: v.array(v.object({ id: whole, name: v.string(), text: v.optional(v.string()) })),
      /** waterVein, gumonSeal, sunstone, waterPurified, windRestored, warmthReturned. */
      story: v.array(v.string()),
      /** Spirit wells that are lit. */
      wells: v.array(v.object({ id: v.string(), name: v.optional(v.string()), at: v.tuple([whole, whole]) })),
    }),
    /** The skill tree as the game shows it, once per start of the game. */
    tree: v.object({
      lanes: v.array(
        v.object({
          kind: v.picklist(["energy", "utility", "combat"]),
          skills: v.array(
            v.object({
              /** Number of the ability. */
              id: whole,
              name: v.string(),
              text: v.optional(v.string()),
              /** Ability points, on normal and on hard. */
              cost: whole,
              hard: whole,
              /** Numbers of the abilities it needs first. */
              needs: v.array(whole),
            }),
          ),
        }),
      ),
    }),
    /** Which picture files are finished. Missing topic: still at work. */
    pictures: v.object({
      /** ori-bf-companion/art.bin */
      art: v.boolean(),
      /** Areas with a painted map in ori-bf-companion/map-<area>.bin */
      maps: v.array(area),
      failed: v.array(v.string()),
    }),
  },
});
