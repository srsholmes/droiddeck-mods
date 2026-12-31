import { defineProtocol, v } from "@mods/kit";

/** Kinds of ammo, by our own names, in the order of the weapon slots. Which number the game gives each is in src/data/ammo.ts. */
export const AMMO = ["9mm", "mp5grenade", "357", "buckshot", "bolt", "rocket", "energy", "hornet", "frag", "satchel", "tripmine", "snark"] as const;
export type Ammo = (typeof AMMO)[number];

const count = v.pipe(v.number(), v.integer(), v.minValue(0));

const step = v.picklist(["waiting", "ok", "failed"]);

/** Everything the helper sends (game-src/game.c), and the only definition of it. A field that is unknown is left out. */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      /** Version of the helper. */
      exporter: v.string(),
      /** Version of the game, as its steam.inf says: "100002". Missing until read. */
      game: v.optional(v.string()),
    }),
    /** What worked so far, for Setup. */
    steps: v.object({
      attached: step,
      /** Whether we are in a level, and in which. Failed: this version of engine.dll is not known. */
      level: step,
      /** Health and ammo. Failed: this version of client.dll is not known, or the player was not found. */
      player: step,
      note: v.optional(v.string()),
      /** Cost of the reading: reads and KB a second, slowest read in ms. Missing until measured. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    status: v.object({
      /**
       * starting: no game, or it is left alone for some seconds. loading: no level, or no player in it yet. menu: the main
       * menu. playing: with vitals and ammo, or only the place if steps.player failed. multiplayer: nothing is read.
       * unsupported: another version. unsafe: there is no proof that it runs with "-insecure", so it is not read; steps.note says why. stopped: gave up; steps.note says why.
       */
      stage: v.picklist(["starting", "loading", "menu", "playing", "multiplayer", "unsupported", "unsafe", "stopped"]),
    }),
    vitals: v.object({
      /** 0 to 100. */
      health: count,
      /** Power of the HEV suit, 0 to 100. Missing when this version of the game does not name it. */
      armour: v.optional(count),
      /** Wearing the HEV suit. */
      hev: v.boolean(),
    }),
    ammo: v.object({
      /** Rounds in the magazine. Missing for things without one. */
      clip: v.optional(count),
      /** Ammo the weapon in hand uses. Missing with `noAmmo`, with `unnamed` and with empty hands. */
      type: v.optional(v.picklist(AMMO)),
      /** The weapon in hand uses a kind of ammo we have no name for. */
      unnamed: v.optional(v.literal(true)),
      /** There is a weapon in hand and it uses no ammo: the crowbar. Missing with empty hands. */
      noAmmo: v.optional(v.literal(true)),
      /** What its second trigger uses. */
      altType: v.optional(v.picklist(AMMO)),
      /** Reserve of each kind, magazine not included. */
      stock: v.partial(v.object(v.entriesFromList(AMMO, count))),
    }),
    place: v.object({
      /** Map name in small letters, for example "bm_c1a2a". Missing outside of a level. */
      map: v.optional(v.string()),
    }),
  },
});
