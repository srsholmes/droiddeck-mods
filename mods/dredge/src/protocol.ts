import { defineProtocol, v, type TopicData } from "@mods/kit";

/** A share, 0 to 1. */
const share = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
/** A place on the chart in the units of the game's own map window, from the chart's middle: x to the right, y upwards. Land ends near 571 and 451, the sea does not. */
const spot = v.object({ x: v.number(), y: v.number() });
const label = v.object({
  name: v.string(),
  x: v.number(),
  y: v.number(),
  /** Which side of the place the text lies on. */
  side: v.picklist(["left", "middle", "right"]),
});
const colour = v.pipe(v.string(), v.regex(/^#[0-9A-F]{6}$/i));

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod (game-src/core/Messages.cs) all follow this file. A field is left out when it is unknown.
 *
 * The spoiler rule: the mod sends only what the game's own windows show this player. Nothing says that something is missing.
 * Texts are in the player's language and arrive a moment after the rest.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection: versions, for the Setup screen. */
    hello: v.object({ exporter: v.optional(v.string()), game: v.optional(v.string()), unity: v.optional(v.string()) }),

    /** How the mod itself is doing. */
    status: v.object({
      /** title: no save is open. stopped: the mod gave up. */
      stage: v.picklist(["title", "playing", "stopped"]),
      /** One entry per topic below, and "pictures". off: it failed three times in a row. */
      parts: v.record(v.string(), v.picklist(["waiting", "ok", "off"])),
      /** The longest turn of each part on the game's own thread so far, ms. */
      slowest: v.record(v.string(), v.number()),
      /** The last thing that went wrong: which part and what kind of error. The log file has the details. */
      error: v.optional(v.string()),
    }),

    /** Pictures copied so far of what this save shows, name to file name in the mod's art folder. */
    art: v.object({ stamp: v.string(), pics: v.record(v.string(), v.string()) }),

    /** Twice a second at most. */
    now: v.object({
      /** Share of the day: 0 is midnight, 0.5 noon. */
      time: share,
      dawn: share,
      dusk: share,
      /** As the game writes it: the first is 1. */
      day: v.number(),
      /** The player reads a 12-hour clock in the game. */
      h12: v.boolean(),
      /** 1: calm, 0: out of their mind. The game shows it as the eye only, and so does the page. */
      calm: share,
      /** Damaged cells the boat can take, and how many it has. One more than hull sinks it. */
      hull: v.number(),
      damage: v.number(),
      money: v.number(),
      /** The dock the boat lies at, or the waters it is in. Missing between two waters. */
      place: v.optional(v.string()),
      docked: v.optional(v.boolean()),
    }),

    /** The paper chart. Changes when a dock is visited for the first time. Empty (no land) until it was read. */
    chart: v.object({
      w: v.number(),
      h: v.number(),
      /** Sectors: letters from the left, numbers from the bottom up, 1 at the bottom. */
      cols: v.number(),
      rows: v.number(),
      /** Drawings of land, by their middle. */
      land: v.array(v.object({ pic: v.string(), x: v.number(), y: v.number(), w: v.number(), h: v.number() })),
      areas: v.array(label),
      /** Every dock is a ring on the game's chart. */
      piers: v.array(spot),
      /** Names, of docks that were visited. */
      docks: v.array(label),
    }),

    boat: v.object({
      x: v.number(),
      y: v.number(),
      /** Degrees from north with the clock, in steps of 22.5 cut to whole ones: the game has sixteen drawings. */
      heading: v.number(),
    }),

    /** What lies on the chart. */
    marks: v.object({
      pots: v.array(v.object({ ...spot.entries, /** One for materials, not for crabs. */ material: v.boolean() })),
      /** The game's red crosses. Without a name: the game gives none either. */
      crosses: v.array(spot),
      wrecks: v.array(spot),
      ooze: v.array(spot),
      /** Put there by the player. kind: 0 to 5 as in the game. */
      stamps: v.array(v.object({ ...spot.entries, kind: v.number(), color: v.optional(colour) })),
      /** Fishing spots marked through the spyglass. The name only when the player has caught that fish. */
      spots: v.array(v.object({ ...spot.entries, name: v.optional(v.string()), pic: v.optional(v.string()) })),
    }),

    hold: v.object({
      grids: v.array(
        v.object({
          kind: v.picklist(["hold", "net"]),
          /** One text per row, from the top: "." no cell, "-" a cell, "x" a broken one. */
          cells: v.array(v.pipe(v.string(), v.regex(/^[.x-]*$/))),
          items: v.array(
            v.object({
              pic: v.string(),
              name: v.optional(v.string()),
              kind: v.picklist(["fish", "gear", "other"]),
              /** Column and row of each cell it lies on. */
              cells: v.array(v.tuple([v.number(), v.number()])),
              /** Degrees against the clock. */
              turn: v.picklist([0, 90, 180, 270]),
              /** What it sells for right now, before what a shop adds. Missing when none like it was sold yet. */
              worth: v.optional(v.number()),
              /** It can be sold, but none was yet: the game's encyclopedia says "???". */
              unsold: v.optional(v.boolean()),
              fresh: v.optional(v.picklist(["fresh", "stale", "rotting", "infected"])),
              /** As the game writes it, in the player's units. */
              size: v.optional(v.string()),
              trophy: v.optional(v.boolean()),
              /** It lies on a broken cell. */
              broken: v.optional(v.boolean()),
              /** What is left of a net or pot, 1 is new. */
              wear: v.optional(share),
            }),
          ),
        }),
      ),
    }),

    /** The journal's pursuits, in the game's words and order. */
    quests: v.object({
      list: v.array(
        v.object({
          name: v.string(),
          done: v.boolean(),
          summary: v.optional(v.string()),
          /** The short line under its name in the journal. */
          now: v.optional(v.string()),
          lines: v.array(v.object({ text: v.string(), done: v.boolean() })),
        }),
      ),
      /** The book being read. */
      book: v.optional(v.object({ name: v.string(), progress: share })),
      /** Research parts on board and in storage. */
      parts: v.optional(v.number()),
    }),

    /** Encyclopedia pages of fish that were caught, in the order of the first catch. */
    fish: v.object({
      list: v.array(
        v.object({
          pic: v.string(),
          name: v.string(),
          text: v.optional(v.string()),
          /** Where it lives, as the encyclopedia says. */
          zone: v.optional(v.string()),
          /** The game's word for the water: coastal, oceanic. Missing for crabs. */
          water: v.optional(v.string()),
          depth: v.optional(v.string()),
          /** The colour the game gives that water. */
          tint: v.optional(colour),
          day: v.boolean(),
          night: v.boolean(),
          gear: v.array(v.picklist(["rod", "pot", "net"])),
          count: v.number(),
          largest: v.optional(v.string()),
          trophy: v.optional(v.boolean()),
          /** An aberration. */
          odd: v.optional(v.boolean()),
          /** It lives in the waters the boat is in. */
          here: v.optional(v.boolean()),
        }),
      ),
    }),
  },
});

type Topic<K extends keyof (typeof protocol)["topics"] & string> = TopicData<typeof protocol, K>;
export type Status = Topic<"status">;
export type Now = Topic<"now">;
export type Chart = Topic<"chart">;
export type Boat = Topic<"boat">;
export type Marks = Topic<"marks">;
export type Crate = Topic<"hold">["grids"][number];
export type Packed = Crate["items"][number];
export type Quests = Topic<"quests">;
export type Fish = Topic<"fish">["list"][number];
