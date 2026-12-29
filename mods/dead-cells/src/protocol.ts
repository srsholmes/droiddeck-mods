import { defineProtocol, v } from "@mods/kit";

const count = v.pipe(v.number(), v.integer());
const natural = v.pipe(count, v.minValue(0));
const rect = v.tuple([natural, natural, natural, natural]);

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      exporter: v.string(),
      /** Version of the mod loader (DCCM). */
      loader: v.optional(v.string()),
      /** The game's own version number, 35 for the build this was made for. Missing until the game itself runs. */
      game: v.optional(count),
      /** True when `game` is the version this was made for. */
      tested: v.optional(v.boolean()),
    }),
    /** How far the game-side mod got. "stopped": it gave up after three errors in a row; `problem` says why. */
    status: v.object({
      stage: v.picklist(["starting", "menu", "run", "stopped"]),
      problem: v.optional(v.string()),
      /** Values this game build did not hand out: "flask", "clock". */
      missing: v.optional(v.array(v.string())),
    }),
    /** Pictures copied from the player's own res.pak. Not ready: the page draws without them. */
    art: v.object({
      ready: v.boolean(),
      /** Folder inside the game folder: ui.png, cardIcons.png (24 px icons) and loading/<backdrop>.png. */
      dir: v.optional(v.string()),
      /** Where a picture sits in ui.png: x, y, width, height. */
      sprites: v.optional(v.record(v.string(), rect)),
      problem: v.optional(v.string()),
    }),
    /** At most twice a second, only when something changed. {"active": false} in the menus. */
    run: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        life: count,
        maxLife: natural,
        gold: natural,
        cells: natural,
        stats: v.object({ brutality: natural, tactics: natural, survival: natural }),
        /** Kills since the last hit taken. Missing where the game does not count them. */
        noHitKills: v.optional(natural),
        /** Kills still needed to lift the curse. Missing without a curse. */
        curse: v.optional(natural),
        /** Whole seconds on the run's clock, the one timed doors use. */
        time: natural,
        /** False while the game holds that clock still: passages, shops, treasure rooms. */
        clock: v.optional(v.boolean()),
        /** Health flask charges. */
        flask: v.optional(v.object({ left: natural, max: natural })),
        /** English name of the biome; in a passage, of where it leads. */
        biome: v.optional(v.string()),
        /** File name of the loading screen that fits, without ".png". */
        backdrop: v.optional(v.string()),
      }),
    ]),
    /** What the player carries. */
    gear: v.object({
      items: v.array(
        v.object({
          slot: v.picklist(["weapon", "skill", "backpack", "amulet", "mutation", "aspect"]),
          /** 0 or 1 for weapons and skills: which button. */
          pos: v.optional(natural),
          /** The game's own id. */
          id: v.string(),
          name: v.string(),
          /** Column and row in cardIcons.png. */
          icon: v.optional(v.tuple([natural, natural])),
          /** Stats the item grows with, main one first. */
          stats: v.optional(v.array(v.picklist(["brutality", "tactics", "survival"]))),
          /** Shots left. Only for weapons that run out. */
          ammo: v.optional(natural),
        }),
      ),
    }),
    /** Rooms the player has stood in, in game tiles. Unexplored rooms are never sent. */
    map: v.object({
      /** Changes with every level and every side area. */
      level: v.string(),
      rooms: v.array(
        v.object({
          id: count,
          x: count,
          y: count,
          w: natural,
          h: natural,
          /** The game's room type: "Combat", "Shop", "Exit". */
          type: v.optional(v.string()),
          /** Where an exit leads, in English. */
          to: v.optional(v.string()),
          /** Openings: x and y inside the room, then 1 when the room behind is explored, 0 when not. */
          links: v.array(v.tuple([count, count, v.picklist([0, 1])])),
        }),
      ),
    }),
    /** Where the player stands, in the same tiles as `map`. */
    here: v.object({ x: count, y: count, room: v.optional(count) }),
    /** Timed doors ahead. "here": in this passage. "next": behind an exit of this biome. "later": further on. */
    doors: v.object({
      doors: v.array(
        v.object({
          name: v.string(),
          /** Run time in seconds at which the door closes: 481 for one that says 8:00. */
          at: natural,
          when: v.picklist(["here", "next", "later"]),
        }),
      ),
    }),
  },
});
