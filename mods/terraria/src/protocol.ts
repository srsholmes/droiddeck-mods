import { defineProtocol, v, type TopicData } from "@mods/kit";

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** An animated item: its file holds this many pictures, one above the other. Missing: one. */
const frames = v.optional(v.pipe(v.number(), v.integer(), v.minValue(2)));
/** World position in tiles, from the top left corner of the world. */
const tile = v.number();
/** The game's own number of an item. Its picture is Content/Images/Item_<id>.xnb. */
const itemId = v.pipe(v.number(), v.integer(), v.minValue(1));
const part = v.picklist(["waiting", "ok", "off"]);

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 * Names are in the player's language. Topics marked "not on a server" are never sent in multiplayer.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      mod: v.string(),
      game: v.optional(v.string()),
      /** The mod sits in the game's folder with its pictures beside it, so the page can read them and the map pieces. Missing: it draws without. */
      files: v.optional(v.boolean()),
    }),

    /** How the mod itself is doing. */
    status: v.object({
      /** stopped: the companion gave up for this start of the game; what it sent before is old. */
      stage: v.picklist(["title", "playing", "stopped"]),
      /** On a server: only what the player's own screen could show is sent. */
      multiplayer: v.boolean(),
      /** One entry per topic below, and "hiding", which waits until there was something to hide. off: it failed three times, or this game version lacks something it needs. */
      parts: v.record(v.string(), part),
      /** Slowest read so far on the game's own thread, ms. */
      slowestMs: v.number(),
      /** Slowest map piece so far, on a background thread, ms. */
      slowestMapMs: v.optional(v.number()),
      /** Parts of the game's own screen that it does not draw now, as asked with "hide". Missing: it draws everything. */
      hidden: v.optional(v.array(v.string())),
      /** The last thing that went wrong. */
      error: v.optional(v.string()),
    }),

    me: v.object({
      life: count,
      lifeMax: count,
      mana: count,
      manaMax: count,
      defense: count,
      dead: v.boolean(),
      /** Seconds until the player is back. Only while dead. */
      respawn: v.optional(count),
      x: tile,
      y: tile,
      /** Where the player stands: forest, desert, snow, jungle, corruption, crimson, hallow, mushroom, beach, dungeon, temple, hell, sky... */
      biome: v.string(),
      /** Below the surface line. */
      underground: v.boolean(),
      /** Number of the painting the game shows behind its own full map: Content/Images/MapBG<n>.xnb. */
      painting: v.pipe(v.number(), v.integer(), v.minValue(1)),
      /** bad: it harms. The game's own debuff flag also marks helpful ones, such as a campfire; those are not bad here. seconds is missing for effects without an end. Picture: Content/Images/Buff_<id>.xnb. */
      buffs: v.array(v.object({ id: count, name: v.string(), seconds: v.optional(count), bad: v.boolean() })),
      /** Where the player last died, as on the game's own map. */
      death: v.optional(v.object({ x: tile, y: tile })),
    }),

    world: v.object({
      name: v.string(),
      /** World size in tiles. */
      w: count,
      h: count,
      /** Depth of the surface line and of the rock layer, tiles. */
      surface: tile,
      rock: tile,
      day: v.boolean(),
      /** Minutes since midnight, 0 to 1439. On a server it is missing without a watch. */
      minutes: v.optional(count),
      /** 0 none, 1 shows hours, 2 half hours, 3 minutes: the best watch the player has. */
      watch: v.pipe(count, v.maxValue(3)),
      /** 0 full moon to 7, the game's order. */
      moon: v.pipe(count, v.maxValue(7)),
      hard: v.boolean(),
      /** Running now: blood-moon, eclipse, slime-rain, pumpkin-moon, frost-moon, goblins, frost-legion, pirates, martians, party, lantern-night, rain, sandstorm. */
      events: v.array(v.string()),
      /** An invasion's attackers still to beat, 0 to 100 percent. */
      invasionLeft: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(100))),
      /** Where everyone starts in this world. */
      home: v.object({ x: tile, y: tile }),
      /** The player's own bed. */
      bed: v.optional(v.object({ x: tile, y: tile })),
    }),

    /**
     * Which pieces of the explored map are written. Piece n covers size x size tiles, counted along the rows, `columns` to a row, one
     * pixel per tile, see-through where nothing was explored: DroidDeckTerraria/map/<n, two digits>.png. The value is its version.
     */
    map: v.object({ size: count, columns: count, pieces: v.record(v.string(), count) }),

    bag: v.object({
      /** s: slot, 0-9 hotbar, 10-49 the rest, 54-57 the ammo slots. k: what it is for. r: rarity, -13 to 11. */
      slots: v.array(
        v.object({
          s: count,
          id: itemId,
          f: frames,
          n: v.string(),
          c: count,
          r: v.number(),
          k: v.picklist(["weapon", "tool", "armor", "accessory", "heal", "mana", "potion", "ammo", "block", "other"]),
          fav: v.optional(v.boolean()),
          /** Weapons that shoot: how much fitting ammunition is carried, and the one used first. */
          ammo: v.optional(v.object({ c: count, id: v.optional(itemId), f: frames, n: v.optional(v.string()) })),
          /** Life or mana one use gives back. */
          gives: v.optional(count),
        }),
      ),
      selected: count,
      /** Empty slots of the 50. */
      free: count,
      /** Copper coins: 100 to a silver, 10,000 to a gold, 1,000,000 to a platinum. */
      coins: count,
      /** Seconds until the next healing potion works. */
      potionWait: v.optional(count),
      /** The best the player carries or wears. Power in percent as the game shows it; armour is defence per place. */
      best: v.object({
        pick: count,
        axe: count,
        hammer: count,
        head: count,
        body: count,
        legs: count,
      }),
    }),

    /** What can be made at this very place with what is in reach. */
    craft: v.object({
      /** All of them; `items` holds at most 150, useful ones first. */
      total: count,
      items: v.array(
        v.object({
          id: itemId,
          f: frames,
          n: v.string(),
          r: v.number(),
          k: v.string(),
          /** Made per go, and how many goes there is material for. */
          c: count,
          times: count,
          pick: v.optional(count),
          axe: v.optional(count),
          hammer: v.optional(count),
          damage: v.optional(count),
          defense: v.optional(count),
          place: v.optional(v.picklist(["head", "body", "legs"])),
          gives: v.optional(count),
          needs: v.array(v.object({ id: itemId, f: frames, n: v.string(), c: count, have: count })),
        }),
      ),
    }),

    /** Not on a server. */
    town: v.object({
      /** head: Content/Images/NPC_Head_<head>.xnb. x, y only where the map is explored. */
      people: v.array(
        v.object({ type: count, name: v.string(), role: v.string(), head: count, homeless: v.boolean(), x: v.optional(tile), y: v.optional(tile) }),
      ),
      /** The game would send these as soon as there is a free room. */
      waiting: v.array(v.object({ type: count, role: v.string(), head: count })),
    }),

    /** Not on a server. Ids are those of src/data/bosses.ts. */
    bosses: v.object({
      beaten: v.array(v.string()),
      /** Beaten, or fought in this world since the game was started: the game itself does not remember a lost fight. */
      met: v.array(v.string()),
      /** The world has crimson instead of corruption. */
      crimson: v.boolean(),
    }),
  },
  commands: {
    /**
     * What the game should not draw on its own screen; "health" is life and mana, "map" the small map or the one over the whole screen.
     * The whole choice every time, an empty list shows everything. The game forgets it after 15 seconds of silence and when the link drops.
     */
    hide: v.object({ parts: v.array(v.picklist(["map", "health"])) }),
  },
});

type P = typeof protocol;
export type Status = TopicData<P, "status">;
export type Me = TopicData<P, "me">;
export type World = TopicData<P, "world">;
export type MapState = TopicData<P, "map">;
export type Bag = TopicData<P, "bag">;
export type Slot = Bag["slots"][number];
export type Craft = TopicData<P, "craft">;
export type Makeable = Craft["items"][number];
export type Town = TopicData<P, "town">;
export type Bosses = TopicData<P, "bosses">;
