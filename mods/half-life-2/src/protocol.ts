import { defineProtocol, v } from "@mods/kit";

/** Ammo types the page knows, by the game's own names. */
export const AMMO = ["Pistol", "357", "SMG1", "SMG1_Grenade", "AR2", "AR2AltFire", "Buckshot", "XBowBolt", "RPG_Round", "Grenade"] as const;
export type Ammo = (typeof AMMO)[number];

const count = v.pipe(v.number(), v.integer(), v.minValue(0));

/**
 * There is no mod in the game. src/feed reads the game's console log and makes these messages from it,
 * so the page and the fixtures work like every other companion. Unknown values are left out.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message of every session. */
    hello: v.object({ source: v.literal("console.log") }),
    /** How far the reading got. */
    reading: v.object({
      /** Our loop in the game is running. False: the log grows, but not by our doing. */
      loop: v.boolean(),
      /** The last reading held a player. False in menus, while loading, or if the command is gone. */
      player: v.boolean(),
      /** True while health and ammo are clearly older than the four seconds they should be: the game runs well under 60 fps. */
      old: v.optional(v.boolean()),
    }),
    vitals: v.object({
      /** 0 to 100; can be above 100 for a moment. */
      health: count,
      /** Wearing the HEV suit. Missing when the game did not say. */
      suit: v.optional(v.boolean()),
    }),
    ammo: v.object({
      /** Rounds in the magazine. Missing for things without one: crowbar, gravity gun, grenades, RPG. */
      clip: v.optional(count),
      /** Ammo the weapon in hand uses. Missing for crowbar, gravity gun and bugbait. */
      type: v.optional(v.picklist(AMMO)),
      /** What its second trigger uses. */
      altType: v.optional(v.picklist(AMMO)),
      /** Was being reloaded when the game was asked. Too short to show: it is over before the next reading. */
      reloading: v.optional(v.boolean()),
      /** Reserve of each type, magazine not included. A type that was not printed is missing. */
      stock: v.partial(v.object(v.entriesFromList(AMMO, count))),
    }),
    place: v.object({
      /** Map name, for example "d1_canals_06". */
      map: v.string(),
      /** Where your eyes are, not your feet, in game units; 1 unit is about 1.9 cm. */
      at: v.optional(v.tuple([v.number(), v.number(), v.number()])),
    }),
    /** Lambda caches in the game's own achievement file. It is written late, normally at the next area. */
    found: v.object({ caches: v.array(v.string()) }),
  },
});
