import { defineProtocol, v, type TopicData } from "@mods/kit";

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** status.save.load of the save a topic belongs to. Only two messages with the same one may be compared. */
const load = v.optional(count);
/** Map units: 1 is 100 pixels of the game's own drawing. x grows to the right, y grows upwards. The whole map is about x -20..21, y -14..13. */
const unit = v.number();

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 * Areas ("zones") are the game's own names: TOWN, CROSSROADS, GREEN_PATH...
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection: versions, for the status screen. */
    hello: v.object({ mod: v.optional(v.string()), game: v.optional(v.string()), unity: v.optional(v.string()), language: v.optional(v.string()) }),

    /** How the mod itself is doing. */
    status: v.object({
      stage: v.picklist(["title", "playing"]),
      /** One entry per topic below, "pictures", and "hiding", which waits until there was something to hide. off: it failed three times or the game version lacks something it needs. */
      parts: v.record(v.string(), v.picklist(["waiting", "ok", "off"])),
      /** Slowest read so far on the game's own thread, ms. */
      slowestMs: v.number(),
      slowestArtMs: v.optional(v.number()),
      /** Parts of the game's own display that it does not draw now, as asked with "hide". Missing: it draws everything. */
      hidden: v.optional(v.array(v.string())),
      /** The last thing that went wrong, for the log. */
      error: v.optional(v.string()),
      /** The open save. load: another number every time one is opened. played: minutes, at that moment. Missing at the title screen. */
      save: v.optional(v.object({ slot: count, load: count, played: count })),
    }),

    knight: v.object({
      /** Whole masks now and at most, without lifeblood. */
      health: count,
      maxHealth: count,
      /** Lifeblood masks. */
      blue: count,
      /** Soul in the main vessel. The most is 99; less while the shade is out. */
      soul: count,
      soulMax: count,
      /** Soul in the extra vessels, 33 each. */
      reserve: count,
      reserveMax: count,
      geo: count,
      resting: v.boolean(),
      /** Only while a shade is out there. x, y are missing where the game has no map. */
      shade: v.optional(v.object({ geo: count, area: v.optional(v.string()), x: v.optional(unit), y: v.optional(unit) })),
    }),

    here: v.object({
      /** Map area, or the game's own zone name where there is no map. */
      zone: v.optional(v.string()),
      /** Its name in the player's language. */
      area: v.optional(v.string()),
      scene: v.optional(v.string()),
      /** Where the player is. Missing in rooms the map does not draw. */
      x: v.optional(unit),
      y: v.optional(unit),
      /** Wayward Compass is equipped. */
      compass: v.boolean(),
      /** False in dreams, the White Palace and Godhome: the game has no map there. */
      mappable: v.boolean(),
    }),

    /** Only what the game's own map would show. Rooms that are not mapped are never sent. */
    map: v.object({
      hasMap: v.boolean(),
      quill: v.boolean(),
      /** Areas whose map is owned. */
      zones: v.array(v.string()),
      /** Middle and size. full: walked and drawn in; otherwise the mapmaker's rough drawing. */
      rooms: v.array(v.object({ id: v.string(), zone: v.string(), pic: v.string(), color: v.string(), x: unit, y: unit, w: unit, h: unit, full: v.boolean() })),
      /** Names of the owned areas in the player's language. */
      labels: v.array(v.object({ zone: v.string(), name: v.string() })),
      /** kind: bench, stag_station, tram, spa, sly, grub, marker_b, dream_gate... Its picture is "pin:<kind>". */
      pins: v.array(v.object({ kind: v.string(), x: unit, y: unit })),
    }),

    charms: v.object({
      load,
      /** Notches owned and filled. */
      slots: count,
      used: count,
      over: v.boolean(),
      equipped: v.array(count),
      /** In the game's own order. name and text in the player's language. half: a White Fragment, which cannot be worn; missing for all others. */
      owned: v.array(
        v.object({ id: count, cost: count, name: v.string(), text: v.string(), pic: v.string(), broken: v.boolean(), half: v.optional(v.boolean()) }),
      ),
    }),

    finds: v.object({
      load,
      /** The game's completion, 0 to 112, counted from the same fields. */
      percent: v.number(),
      groups: v.array(v.object({ id: v.string(), got: v.number(), of: v.number() })),
      /** Ids of src/data/things.ts that were found. */
      grubs: v.array(v.string()),
      shards: v.array(v.string()),
      vessels: v.array(v.string()),
      /** Areas the player has been to. */
      visited: v.array(v.string()),
      /** Loose shards (4 make a mask) and fragments (3 make a vessel) carried now. */
      shardPieces: count,
      vesselPieces: count,
      /** Freed grubs whose reward was not collected yet. */
      grubGifts: count,
      /** Pale ore carried. */
      ore: count,
      /** Nail upgrades done, 0 to 4. */
      nail: count,
      nailsmith: v.boolean(),
      grubfather: v.boolean(),
    }),

    /** The Hunter's Journal: only creatures the player has beaten, in the game's order. Empty until it is carried. */
    journal: v.object({
      load,
      has: v.boolean(),
      /** Texts in the player's language. note: the hunter's own words, only once they were earned. */
      list: v.array(v.object({ id: v.string(), name: v.string(), text: v.string(), pic: v.string(), note: v.optional(v.string()) })),
    }),
    /** How many more of a creature it takes until its note. Apart from the texts, because it changes with every fight. */
    kills: v.object({ load, left: v.record(v.string(), count) }),

    /** Pictures the mod copied from the running game. pics: name to [sheet, x, y, width, height] in pixels from the top left. Width 0: the game has an empty picture there. */
    art: v.object({
      stamp: v.string(),
      done: v.boolean(),
      /** stamp: when the sheet was made, for the browser's cache. */
      sheets: v.array(v.object({ file: v.string(), stamp: v.optional(v.string()), w: count, h: count })),
      pics: v.record(v.string(), v.pipe(v.array(v.number()), v.length(5))),
    }),
  },
  commands: {
    /**
     * What the game should not draw on its own screen; "health" is masks and soul. The whole choice every time, an empty list
     * shows everything. The game forgets it after 15 seconds of silence and when the link drops.
     */
    hide: v.object({ parts: v.array(v.picklist(["health", "geo"])) }),
  },
});

type P = typeof protocol;
export type Status = TopicData<P, "status">;
export type Knight = TopicData<P, "knight">;
export type Here = TopicData<P, "here">;
export type MapState = TopicData<P, "map">;
export type Charms = TopicData<P, "charms">;
export type Finds = TopicData<P, "finds">;
export type Journal = TopicData<P, "journal">;
export type Kills = TopicData<P, "kills">;
export type Art = TopicData<P, "art">;
