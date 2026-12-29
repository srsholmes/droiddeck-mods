import { defineProtocol, v, type TopicData } from "@mods/kit";

/** A share of a tank or of health, 0 to 1. */
const share = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
/** Game metres from the sun, seen from above. x grows to the right, y grows upwards. The outermost planet is near 20000. */
const spot = v.object({ x: v.number(), y: v.number() });
/** Text from the game, without its own marks for colour and size, such as <color=orange>. */
const words = v.pipe(
  v.string(),
  v.transform((text) => text.replace(/<\/?(?:color|size|b|i|material|quad)\b[^>]*>/gi, "")),
);

/** heard: known from a rumour only. visited: the player was there. */
const known = v.picklist(["heard", "visited"]);

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 *
 * The spoiler rule: the mod sends only what the player's own ship log shows. The page never says that anything is missing,
 * and never shows an id: ids are the game's inner names.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection: versions, for the Setup screen. */
    hello: v.object({ mod: v.optional(v.string()), game: v.optional(v.string()), unity: v.optional(v.string()), language: v.optional(v.string()) }),

    /** How the mod itself is doing. */
    status: v.object({
      /** loading: between two loops, or the log was not read yet. elsewhere: no log and no map there. stopped: the mod gave up. */
      stage: v.picklist(["title", "loading", "playing", "elsewhere", "stopped"]),
      /** One entry per topic below, and "pictures". off: it failed three times. */
      parts: v.record(v.string(), v.picklist(["waiting", "ok", "off"])),
      /** The longest turn of each part on the game's own thread so far, ms. */
      slowest: v.record(v.string(), v.number()),
      /** The last thing that went wrong: which part and what kind of error. The details are in the log file, they can name places. */
      error: v.optional(v.string()),
    }),

    /** Pictures copied so far of what the log shows, name to file name in the mod's art folder. Empty at the title screen. */
    art: v.object({ stamp: v.string(), pics: v.record(v.string(), v.string()) }),

    /** The ship log as the player's own ship shows it. Empty at the title screen. */
    log: v.object({
      entries: v.array(
        v.object({
          id: v.string(),
          /** In the player's language. Can change once the place is visited. */
          name: words,
          state: known,
          /** Middle of the card on the rumour map. A card of size 1 is 110 wide and 145 high; y grows upwards. */
          x: v.number(),
          y: v.number(),
          /** 0.6 to 2. */
          size: v.pipe(v.number(), v.minValue(0.1)),
          /** Frame colour, #RRGGBB. */
          color: v.string(),
          /** Planet it is on, an id from bodies. */
          body: v.optional(v.string()),
          /** The card it hangs under. */
          parent: v.optional(v.string()),
          /** The game's "!": something on it was not read in the ship yet. */
          unread: v.boolean(),
          /** The game's "*": there is more to explore here. */
          more: v.boolean(),
          /** Grows with every discovery: the highest is the newest. Missing when the game does not say. */
          order: v.optional(v.number()),
          /** The notes, in the game's order. */
          facts: v.array(words),
          /** Its photo in art. Missing for a place only heard of. */
          pic: v.optional(v.string()),
        }),
      ),
      /** Arrows between cards; both ends are always in entries. facts: what the arrow says. */
      links: v.array(v.object({ from: v.string(), to: v.string(), facts: v.array(words) })),
      /** Planets with at least one card, in the order of the game's planet page. */
      bodies: v.array(v.object({ id: v.string(), name: words, state: known, unread: v.boolean(), pic: v.optional(v.string()) })),
      /** The game's own sentence for "more to explore", in the player's language. */
      moreText: v.optional(words),
    }),

    /** Every 2 seconds, empty at the title screen. Planets the log knows, never the ones the game keeps off its planet page. */
    sky: v.object({
      /** of: the planet it circles, when that one is here too. */
      bodies: v.array(v.object({ id: v.string(), ...spot.entries, of: v.optional(v.string()) })),
      /** Missing where the game's own map has no marker either. */
      me: v.optional(spot),
      ship: v.optional(spot),
    }),

    suit: v.object({
      wearing: v.boolean(),
      /** oxygen and fuel only while wearing the suit. */
      oxygen: v.optional(share),
      oxygenSeconds: v.optional(v.number()),
      fuel: v.optional(share),
      health: v.optional(share),
      leak: v.boolean(),
      refilling: v.boolean(),
    }),

    ship: v.object({
      /** lost: broken for good in this loop. */
      state: v.picklist(["ok", "lost"]),
      aboard: v.boolean(),
      reactor: v.boolean(),
      noPower: v.boolean(),
      fuel: v.optional(share),
      oxygen: v.optional(share),
      /** Broken parts, named by the game. repaired: how far the repair is. */
      damaged: v.array(v.object({ name: words, kind: v.picklist(["hull", "part"]), repaired: v.optional(share) })),
    }),

    /** seconds since the player woke up. Missing while time stands still. */
    clock: v.object({ seconds: v.optional(v.number()) }),
  },
});

export type Log = TopicData<typeof protocol, "log">;
export type Entry = Log["entries"][number];
export type Body = Log["bodies"][number];
export type Sky = TopicData<typeof protocol, "sky">;
export type Suit = TopicData<typeof protocol, "suit">;
export type Ship = TopicData<typeof protocol, "ship">;
export type Status = TopicData<typeof protocol, "status">;
export type Art = TopicData<typeof protocol, "art">;
