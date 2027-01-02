import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
const whole = v.pipe(v.number(), v.integer());
const from0 = v.pipe(whole, v.minValue(0));
/** A place in the level, in tenths of a metre: X, Y and up, as the engine counts. Seen from above with X up, Y goes to the right. */
const place = v.tuple([whole, whole, whole]);

/** waiting: not begun. reading: what is there is not all yet, and may be nothing. done: all of it. off: it could not be read, and `note` says why. */
const state = v.picklist(["waiting", "reading", "done", "off"]);
const note = v.optional(v.string());
/** A level's file name, without what the game adds for its main part. */
const level = v.optional(v.string());

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the helper all follow this file. A field is left out when it is unknown, never 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the helper, the same as in companion.json. */
      exporter: v.string(),
      /** Build of the game: a name, or eight digits for one that is not known. Missing until it was seen. */
      game: v.optional(v.string()),
      /** false: another build than the one this was made for. It may still work. */
      known: v.optional(v.boolean()),
    }),
    /** What has to work, in order. */
    steps: v.object({
      attached: step,
      /** The game's lists of names and objects were found. */
      tables: step,
      game: step,
      skater: step,
      /** ok: the shapes of a level were read. Each of the three below may fail alone, and the rest goes on. */
      map: step,
      /** ok: the missions were read. */
      tasks: step,
      /** ok: the tricks of others were read, and which of them were done. */
      spots: step,
      note,
      /** Reads and KB a second, and the slowest read in ms. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    status: v.object({
      stage: v.picklist(["starting", "menu", "playing", "replay", "unsupported", "stopped"]),
      /**
       * Reading the game is slow here just now, and so that it costs the game no more than a small part of the time the level and the
       * missions had to wait: for so many percent of the last ten seconds, 50 to 100 in steps of 10. Missing when it was less than half.
       */
      waits: v.optional(v.pipe(whole, v.minValue(50), v.maxValue(100))),
    }),
    place: v.object({
      /** The level's file name. */
      level: v.string(),
      /** What the game's own menu calls it. Missing for maps that are not in its list. */
      name: v.optional(v.string()),
    }),
    /** What the game's own menu calls its levels. Empty while the names are looked up. */
    levels: v.object({ list: v.array(v.object({ level: v.string(), name: v.string() })) }),
    /** The missions he has in the save he plays. Sent again a second or two after the game changed one. */
    tasks: v.object({
      state,
      note,
      /** The profile holds several saves. It is the first one until the missions of another change. */
      saves: v.optional(v.boolean()),
      /** As the game keeps them. Names and texts are the game's own, in its language, and may hold `{NAMES}` of numbers and `<tags>`. */
      list: v.array(
        v.object({
          id: v.string(),
          /** Missing when the game's definition of it was not found. */
          title: v.optional(v.string()),
          text: v.optional(v.string()),
          level,
          tracked: v.optional(v.boolean()),
          steps: v.array(
            v.object({
              done: v.boolean(),
              /** It is the one that is on. */
              now: v.optional(v.boolean()),
              /** Many have none. */
              text: v.optional(v.string()),
              level,
              /** Who to talk to: the `name` of a quest giver in `things`. */
              giver: v.optional(v.string()),
              /** Where to go: the game's name of a stop. */
              node: v.optional(v.string()),
              /** Where it is to be done: the `name` of a challenge in `things`. */
              from: v.optional(v.string()),
              to: v.optional(v.string()),
            }),
          ),
        }),
      ),
      /**
       * What people in the loaded level have to give: not begun, not done before, and nothing else has to be done first as far
       * as the game's list tells. Missing until the level and the game's list were read, and for good when that did not work.
       */
      offers: v.optional(
        v.array(
          v.object({
            id: v.string(),
            /** The `name` of a quest giver in `things`. */
            giver: v.string(),
            title: v.optional(v.string()),
            text: v.optional(v.string()),
            level,
          }),
        ),
      ),
    }),
    /** The tricks that somebody once did at a real place, as the game has them for all its levels: what can be
     * done. While it is `reading` all of them may be there already, and only words or what the profile says be missing. */
    tricks: v.object({
      state,
      note,
      list: v.array(
        v.object({
          id: v.string(),
          level,
          /** The game's words: who, which trick, in which video. */
          title: v.optional(v.string()),
          text: v.optional(v.string()),
          /** Where each part of it starts and ends, by the `name` of challenges in `things`. Missing when the game says none. */
          route: v.optional(v.array(v.tuple([v.string(), v.string()]))),
        }),
      ),
    }),
    /**
     * Which of `tricks` he did, by id. Sent again a few seconds after another one was. It goes back to `reading` when nobody listened for a
     * while: what is new in the next list that is `done` was not done just now then.
     */
    done: v.object({ state, note, list: v.array(v.string()) }),
    /** Where he is and has just been, for the map. Missing in the menus. */
    way: v.object({
      /** Of this start of the game: the points are counted in it. */
      run: v.string(),
      /** As in `place`: all of it is in this level. */
      level: v.string(),
      /** The number of the last point. It only grows in one run: with it the page knows which points are new. */
      n: from0,
      /** Where he is now. */
      at: place,
      /** Where he is going, in degrees from X to Y. Missing until he moved. */
      dir: v.optional(v.pipe(whole, v.minValue(0), v.maxValue(359))),
      /**
       * The last 40 points, oldest first, half a metre apart or more: where, how (0 riding, 1 in the air, 2 bailing, 3 on
       * foot), and a 1 at the end when it does not follow from the one before: he was put there.
       */
      points: v.array(
        v.union([v.strictTuple([whole, whole, whole, v.picklist([0, 1, 2, 3])]), v.strictTuple([whole, whole, whole, v.picklist([0, 1, 2, 3]), v.literal(1)])]), // strict: a plain one would drop the 1
      ),
    }),
    /** What the game itself marks in the loaded level. Sent again when another part of the level was loaded, and now and then while a level takes long: `reading`, with what there is. */
    things: v.object({
      level: v.string(),
      state,
      note,
      /** There are more than are read. */
      more: v.optional(v.boolean()),
      list: v.array(
        v.object({
          /**
           * rail, ledge: the game's own word for a line that can be ground. Most ledges are marked nowhere in the game.
           * challenge: where one takes place. way: to other levels; with a name it is a place that the map menu of the game lists. shop: the skate shop. quest: somebody who gives them.
           */
          kind: v.picklist(["rail", "ledge", "challenge", "way", "shop", "quest"]),
          /** X, Y, up, X, Y, up ... in tenths of a metre. One place, or for rails and ledges the line of them. */
          points: v.array(whole),
          /** Challenges and quest givers: what the game's makers call it; no text for the player. Ways: what the map menu calls it. */
          name: v.optional(v.string()),
        }),
      ),
    }),
    /** What stands in the loaded level, seen from above: the box around every mesh. What lies under a roof is left out. Sent again like `things`, and like those with what there is while it is `reading`. */
    shapes: v.object({
      level: v.string(),
      state,
      note,
      /** The smallest are left out: a message can only hold so much. Or there are more than are read. */
      more: v.optional(v.boolean()),
      /**
       * Eight numbers for each, the lowest top first: its middle X and Y, half its size along and across, how far "along" is
       * turned from X to Y (tenths of a degree, 0 to 1799), its bottom and its top, in tenths of a metre, and what it is by the
       * words in the name of the mesh: 0 no word fits, 1 building, 2 street, 3 pavement or square, 4 stairs, 5 rail, 6 ledge,
       * 7 bench, 8 planter, 9 barrier or fence, 10 water or fountain, 11 grass or soil, 12 pole, lamp or sign, 13 car, 14 kerb, 15 ramp, 16 statue.
       * What of 4 to 16 lies under a roof is there too: a building's box may reach over the square before it.
       */
      boxes: v.array(whole),
      /** Trees and bushes, five numbers each: X, Y, how far it reaches, bottom, top. */
      green: v.array(whole),
    }),
  },
});
