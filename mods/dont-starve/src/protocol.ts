import { defineProtocol, v, type TopicData } from "@mods/kit";

/** What an ingredient counts as in the crock pot: { meat: 0.5, fish: 1 }. From the running game. */
const cook = v.record(v.string(), v.number());

/** One stack. Ids are the game's own names for things ("cutgrass"); `image` is only sent when it differs from the id. */
const item = v.object({
  id: v.string(),
  name: v.optional(v.string()),
  image: v.optional(v.string()),
  /** box: something you have open right now. worn: in your hand, on your body or head; not counted for crafting. */
  where: v.picklist(["bag", "pack", "box", "worn"]),
  n: v.number(),
  /** 1 fresh, below 0.5 stale, 0.2 and below spoiled. Missing for things that do not spoil. */
  fresh: v.optional(v.number()),
  /** Game seconds until it is rotten where it is now. Missing while it does not age. */
  rots: v.optional(v.number()),
  /** What is left of a tool or torch, 0 to 1. */
  uses: v.optional(v.number()),
  /** What eating one gives you now, staleness included. Missing for things you cannot eat. */
  hunger: v.optional(v.number()),
  health: v.optional(v.number()),
  sanity: v.optional(v.number()),
  cook: v.optional(cook),
  /** The crock pot's own name for it, when different from the id. */
  cookAs: v.optional(v.string()),
});

const need = v.object({ id: v.string(), name: v.optional(v.string()), n: v.number() });

const recipe = v.object({
  id: v.string(),
  name: v.optional(v.string()),
  image: v.optional(v.string()),
  /** The game's name of the crafting tab. */
  tab: v.optional(v.string()),
  needs: v.array(need),
  /** Not learned yet, but the machine beside you teaches it. */
  new: v.optional(v.boolean()),
  /** How many you get, when more than one. */
  gives: v.optional(v.number()),
});

const dish = v.object({
  id: v.string(),
  name: v.optional(v.string()),
  hunger: v.optional(v.number()),
  health: v.optional(v.number()),
  sanity: v.optional(v.number()),
  /** Days until rotten when fresh. */
  keeps: v.optional(v.number()),
  /** Seconds in the pot. */
  cooks: v.optional(v.number()),
});

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. A field that could not be read is left out.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      exporter: v.string(),
      game: v.optional(v.string()),
      stage: v.picklist(["menu", "world"]),
      /** A paid expansion is switched on. The crock pot helper only knows the base game's dishes. */
      dlc: v.optional(v.boolean()),
      /** Parts of the game's own screen that it does not draw now, as asked with "hide". Missing: it draws everything. */
      hidden: v.optional(v.array(v.string())),
    }),
    /** You. At most twice a second. */
    me: v.object({
      name: v.optional(v.string()),
      /** Health, hunger and sanity are rounded up, as on the game's own meters. */
      health: v.optional(v.number()),
      maxHealth: v.optional(v.number()),
      /** The maximum without lost hearts; only sent when some are lost. */
      fullHealth: v.optional(v.number()),
      dead: v.optional(v.boolean()),
      hunger: v.optional(v.number()),
      maxHunger: v.optional(v.number()),
      hungerPerDay: v.optional(v.number()),
      sanity: v.optional(v.number()),
      maxSanity: v.optional(v.number()),
      fullSanity: v.optional(v.number()),
      /** Change right now; negative is losing it. */
      sanityPerMinute: v.optional(v.number()),
      insane: v.optional(v.boolean()),
      /** Body temperature in degrees. Below 0 you are freezing. */
      warmth: v.optional(v.number()),
      /** The growling has started. Never sent before the game itself lets you hear it. */
      hounds: v.optional(v.boolean()),
      /** It is dark out there (night, or underground) and light falls on you, from whatever it is. Never sent by day. */
      lit: v.optional(v.boolean()),
    }),
    time: v.object({
      /** 1 is the first day. */
      day: v.optional(v.number()),
      phase: v.optional(v.picklist(["day", "dusk", "night"])),
      /** Seconds until the next phase. */
      left: v.optional(v.number()),
      /** Where the clock hand is, 0 to 1. */
      at: v.optional(v.number()),
      /** The 16 parts of the clock, 30 seconds each. */
      daySegs: v.optional(v.number()),
      duskSegs: v.optional(v.number()),
      nightSegs: v.optional(v.number()),
      moon: v.optional(v.string()),
      /** It is night and the sky gives light enough to be safe: a full moon that no lightning has darkened. */
      moonlit: v.optional(v.boolean()),
      place: v.optional(v.picklist(["surface", "caves", "ruins"])),
      season: v.optional(v.string()),
      /** Days left in the season and days it has lasted. Missing when the seasons do not change. */
      seasonLeft: v.optional(v.number()),
      seasonDay: v.optional(v.number()),
      seasonFixed: v.optional(v.boolean()),
      /** Outside temperature in degrees. */
      outside: v.optional(v.number()),
    }),
    /** Everything the game itself counts for crafting, plus what you wear. At most once a second. */
    bag: v.object({ items: v.array(item) }),
    /** Recipes you know, and those the machine beside you teaches. */
    book: v.object({ recipes: v.array(recipe) }),
    /** The crock pot's dishes with the running game's numbers, and a few common ingredients to suggest. Once per world. */
    dishes: v.object({
      dishes: v.array(dish),
      fetch: v.array(v.object({ id: v.string(), name: v.optional(v.string()), cook })),
    }),
  },
  commands: {
    /**
     * What the game should not draw on its own screen; "meters" is health, hunger and sanity. The whole choice every time, an empty
     * list shows everything. The game forgets it after 15 seconds of silence and when the link drops.
     */
    hide: v.object({ parts: v.array(v.picklist(["clock", "meters"])) }),
  },
});

type T = typeof protocol;
export type Hello = TopicData<T, "hello">;
export type Me = TopicData<T, "me">;
export type Time = TopicData<T, "time">;
export type Item = TopicData<T, "bag">["items"][number];
export type Recipe = TopicData<T, "book">["recipes"][number];
export type DishInfo = TopicData<T, "dishes">["dishes"][number];
export type Fetchable = TopicData<T, "dishes">["fetch"][number];
