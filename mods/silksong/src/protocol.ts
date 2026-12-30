import { defineProtocol, v, type TopicData } from "@mods/kit";

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** Map units: the game map's own. x grows to the right, y grows upwards. */
const unit = v.number();

/** status.save.load of the save a topic belongs to. Only two messages with the same one may be compared. */
const load = v.optional(count);

const tool = v.picklist(["red", "blue", "yellow", "skill"]);

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 * Areas ("zones") are the game's own names: MOSS_CAVE, BONETOWN, GREYMOOR...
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

    hornet: v.object({
      /** Whole masks now and at most, without lifeblood. */
      health: count,
      maxHealth: count,
      /** Lifeblood masks. */
      blue: count,
      /** Silk on the spool, and how much it holds. */
      silk: count,
      silkMax: count,
      rosaries: count,
      /** Shell shards. */
      shards: count,
      resting: v.boolean(),
      /** Only while a cocoon is out there. area: its name in the player's language. x, y are missing where the game's map would not show it. */
      cocoon: v.optional(v.object({ rosaries: count, area: v.optional(v.string()), x: v.optional(unit), y: v.optional(unit) })),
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
      /** The Compass is equipped. */
      compass: v.boolean(),
      /** False in memories and other places the game has no map of. */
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
      /** The player's own markers, marker_0 to marker_4. The game's own pins are not sent. kind is the name of its picture: "pin:<kind>". */
      pins: v.array(v.object({ kind: v.string(), x: unit, y: unit })),
    }),

    crest: v.object({
      load,
      /** The crest that is worn. name and text in the player's language. */
      name: v.string(),
      text: v.string(),
      pic: v.string(),
      /** Middle and size of the crest's picture, in the units of the slots. Missing until the game has loaded it. */
      x: v.optional(v.number()),
      y: v.optional(v.number()),
      w: v.optional(v.number()),
      h: v.optional(v.number()),
      /** Around the middle of the crest, y up. extra: a slot that belongs to no crest, without a place. tool: an id of tools below. */
      slots: v.array(v.object({ x: v.number(), y: v.number(), kind: tool, locked: v.boolean(), extra: v.optional(v.boolean()), tool: v.optional(v.string()) })),
      /** Every tool and skill owned, in the game's own order. left and most: uses, only for a tool that runs out. */
      tools: v.array(
        v.object({ id: v.string(), name: v.string(), text: v.string(), kind: tool, pic: v.string(), left: v.optional(count), most: v.optional(count) }),
      ),
    }),

    /** Accepted wishes only, as in the game's own list. */
    tasks: v.object({
      load,
      list: v.array(
        v.object({
          id: v.string(),
          name: v.string(),
          /** What kind of wish, in the player's language, and its colour. */
          type: v.string(),
          color: v.string(),
          text: v.string(),
          pic: v.string(),
          main: v.boolean(),
          done: v.boolean(),
          /** Everything asked for is there: hand it in. */
          ready: v.boolean(),
          /** What it counts. need is missing where the game does not give the total away. money: rosaries or shell shards, which go up all the time. */
          steps: v.array(v.object({ name: v.optional(v.string()), have: count, need: v.optional(count), money: v.optional(v.boolean()) })),
        }),
      ),
    }),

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
     * What the game should not draw on its own screen; "health" is masks and silk. The whole choice every time, an empty list
     * shows everything. The game forgets it after 15 seconds of silence and when the link drops.
     */
    hide: v.object({ parts: v.array(v.picklist(["health", "money"])) }),
  },
});

type P = typeof protocol;
export type Status = TopicData<P, "status">;
export type Hornet = TopicData<P, "hornet">;
export type Here = TopicData<P, "here">;
export type MapState = TopicData<P, "map">;
export type Crest = TopicData<P, "crest">;
export type Tasks = TopicData<P, "tasks">;
export type Art = TopicData<P, "art">;
