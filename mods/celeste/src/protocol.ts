import { defineProtocol, v } from "@mods/kit";

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. Leave a field out when it is unknown; never send 0 or "".
 *
 * Places are in the game's own pixels: a tile is 8, a screen 320 x 180, y grows downwards.
 * Berries are named as the game names them: "<room>:<number>".
 */
const berry = v.object({ id: v.string(), room: v.string(), x: v.number(), y: v.number() });
const threeSides = v.array(v.boolean()); // A-side, B-side, C-side; shorter when the chapter has fewer

export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. files: the game's folder is where the page can read maps and pictures. */
    hello: v.object({ mod: v.string(), game: v.optional(v.string()), files: v.optional(v.boolean()) }),

    /** parts: each topic is waiting, ok or off. slowestMs: longest time one read took on the game's thread. */
    status: v.object({
      /** stopped: the companion gave up for this start of the game; what it sent before is old. */
      stage: v.picklist(["menu", "playing", "stopped"]),
      parts: v.record(v.string(), v.picklist(["waiting", "ok", "off"])),
      slowestMs: v.number(),
      error: v.optional(v.string()),
    }),

    /** Once per chapter entered. */
    chapter: v.object({
      id: v.number(),
      /** 0 A-side, 1 B-side, 2 C-side. */
      side: v.number(),
      name: v.string(),
      /** Content/Maps/<map>.bin */
      map: v.string(),
      /** Picture in the game's Gui atlas, like "areas/city". */
      emblem: v.string(),
      /** The chapter card's colours, "rrggbb". */
      base: v.string(),
      accent: v.string(),
      /** Spikes picture set of this chapter: "default", "outline", "cliffside", ... */
      spikes: v.optional(v.string()),
      rooms: v.array(v.object({ n: v.string(), x: v.number(), y: v.number(), w: v.number(), h: v.number() })),
      /** Start, then one per checkpoint. room: the checkpoint's room, missing for the start. */
      sections: v.array(v.object({ name: v.optional(v.string()), room: v.optional(v.string()), berries: v.array(berry) })),
      /** The chapter has one of these. */
      hasCassette: v.boolean(),
      hasHeart: v.boolean(),
      golden: v.optional(v.string()),
    }),

    /** What this save has found in the chapter being played. Sent when it changes. */
    found: v.object({
      /** Whose list this is: the id and side of `chapter`. */
      chapter: v.number(),
      side: v.number(),
      /** Save slot, 0 to 2. */
      slot: v.number(),
      /** Play time of the whole save in minutes. It can go back a little: a killed game starts again from the last written file. */
      fileMinutes: v.number(),
      /** Every berry this save ever took here, the golden one too. */
      berries: v.array(v.string()),
      cassette: v.boolean(),
      heart: v.boolean(),
      /** Rooms entered since this visit began. The game forgets them afterwards; the page does not. */
      rooms: v.array(v.string()),
      /** Rooms with a checkpoint this save has reached. */
      checkpoints: v.array(v.string()),
    }),

    /** Twice a second at most. */
    now: v.object({
      /** The id and side of `chapter`. */
      chapter: v.number(),
      side: v.number(),
      room: v.string(),
      /** Missing between a death and the next try. Rounded to a tile. */
      x: v.optional(v.number()),
      y: v.optional(v.number()),
      /** Since entering this room; the game counts them. */
      roomDeaths: v.number(),
      /** Whole minutes of play since entering this room. */
      roomMinutes: v.number(),
      /** This visit to the chapter. */
      deaths: v.number(),
      minutes: v.number(),
      paused: v.boolean(),
      /** Carrying the golden berry: one death and it is gone. */
      golden: v.boolean(),
    }),

    /** What the current room is made of: the game's names of the things placed in it, each once. */
    room: v.object({ n: v.string(), things: v.array(v.string()), wind: v.optional(v.boolean()) }),

    /** The whole save. */
    journal: v.object({
      berries: v.number(),
      goldens: v.number(),
      hearts: v.number(),
      cassettes: v.number(),
      deaths: v.number(),
      /** How many sides the save has opened: 1, 2 or 3. */
      sides: v.number(),
      chapters: v.array(
        v.object({
          id: v.number(),
          /** Missing when this save has not reached the chapter. */
          name: v.optional(v.string()),
          emblem: v.optional(v.string()),
          /** Prologue and epilogue: nothing to collect. */
          interlude: v.boolean(),
          /** Found and there: the A-side's red berries, golden and moon berries aside. */
          berries: v.number(),
          total: v.number(),
          cassette: v.boolean(),
          done: threeSides,
          /** Empty when the chapter has none that count: prologue, epilogue and Farewell. */
          hearts: threeSides,
          goldens: threeSides,
        }),
      ),
    }),
  },
});

type Topics = typeof protocol.topics;
export type Chapter = v.InferOutput<Topics["chapter"]>;
export type Found = v.InferOutput<Topics["found"]>;
export type Now = v.InferOutput<Topics["now"]>;
export type Room = v.InferOutput<Topics["room"]>;
export type Journal = v.InferOutput<Topics["journal"]>;
export type Status = v.InferOutput<Topics["status"]>;
