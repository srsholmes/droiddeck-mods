import { defineProtocol, v, type TopicData } from "@mods/kit";

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** 0 empty to 1 full. */
const part = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
/** Of the opened save, another number each time one is opened. What belongs to another save than `status.load` is not shown. */
const load = count;
/** Name of a picture in the topic `art`. The picture itself may come later, or never. */
const pic = v.optional(v.string());

/** What troubles a follower, the game's own words for it. The worst comes first. */
export const TROUBLES = [
  "dissenting",
  "starving",
  "ill",
  "injured",
  "freezing",
  "burning",
  "overheating",
  "soaked",
  "exhausted",
  "hungry",
  "tired",
  "homeless",
  "drunk",
] as const;

const trait = v.object({ name: v.string(), text: v.optional(v.string()), good: v.boolean(), pic });

const follower = v.object({
  /** The game's own number for them; it stays the same. */
  id: v.number(),
  name: v.string(),
  level: v.optional(count),
  /** In days. */
  age: v.optional(count),
  /** An elder: does not work any more. */
  old: v.optional(v.boolean()),
  child: v.optional(v.boolean()),
  disciple: v.optional(v.boolean()),
  married: v.optional(v.boolean()),
  /** Empty: all is well. A newer game may know troubles this list does not; they are left out. */
  troubles: v.array(v.picklist(TROUBLES)),
  /** Where they are when not at home. Missing: at home, or following the Lamb. */
  away: v.optional(v.picklist(["prison", "mission", "demon", "dungeon"])),
  /** The game's name of the job, such as "Farmer", in the game's language. */
  role: v.optional(v.string()),
  /** What they do right now: the game's FollowerTaskType, such as "Sleep". The page has words for those it knows. */
  task: v.optional(v.string()),
  /** 1 is full, rested and healthy. */
  food: v.optional(part),
  rest: v.optional(part),
  health: v.optional(part),
  /** To the next level. */
  loyalty: v.optional(part),
  traits: v.optional(v.array(trait)),
  /** The portrait. It changes with what they wear. */
  pic,
});

const thing = v.object({
  /** The game's ITEM_TYPE, such as "LOG". */
  id: v.string(),
  /** In the game's language. */
  name: v.string(),
  count,
  kind: v.picklist(["food", "seed", "material", "money", "gift", "other"]),
  pic,
});

const gear = v.object({ name: v.string(), text: v.optional(v.string()), level: v.optional(count), pic });

const player = v.object({
  /** The second player is the Goat. */
  who: v.picklist(["lamb", "goat"]),
  /** Hearts in halves, as the game counts them: 1 is half a heart. */
  red: count,
  redMax: count,
  /** Extra hearts that do not come back. Missing: none. */
  spirit: v.optional(count),
  spiritMax: v.optional(count),
  blue: v.optional(count),
  black: v.optional(count),
  fire: v.optional(count),
  ice: v.optional(count),
  /** What curses cost. */
  fervour: v.optional(part),
  weapon: v.optional(gear),
  curse: v.optional(gear),
  relic: v.optional(v.object({ ...gear.entries, charge: v.optional(part) })),
  /** The tarot cards of this crusade, oldest first. */
  cards: v.array(v.object({ id: v.string(), name: v.string(), text: v.optional(v.string()), pic })),
});

const node = v.object({
  /** Column and layer of the game's map; layer 0 is the start, at the bottom. */
  x: v.number(),
  y: v.number(),
  /** Where the game draws it. Any unit; y grows upwards. */
  at: v.tuple([v.number(), v.number()]),
  /** The game's NodeType, such as "Tarot". Missing: the game shows a question mark, and nothing more is sent. */
  kind: v.optional(v.string()),
  /** next: can be chosen after this place. */
  state: v.picklist(["done", "here", "next", "later"]),
  /** Numbers in `nodes` of the places a way leads to. */
  to: v.array(count),
  pic,
});

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks and the mod
 * (game-src/core/Messages.cs) follow this file. A field is left out when it is unknown.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the mod, the same as in companion.json. */
      exporter: v.string(),
      game: v.optional(v.string()),
      unity: v.optional(v.string()),
    }),

    /** How the mod itself is doing. */
    status: v.object({
      /** title: no save is open. playing: one is. stopped: after an error, until the game starts again. */
      stage: v.picklist(["title", "playing", "stopped"]),
      load: v.optional(load),
      /** One entry for each topic below, and "pictures". off: it failed three times, or this version of the game lacks what it needs. */
      parts: v.record(v.string(), v.picklist(["waiting", "ok", "off"])),
      /** Longest turn of each part so far on the game's own thread, ms. */
      slowest: v.record(v.string(), v.number()),
      error: v.optional(v.string()),
    }),

    /** The cult as a whole. */
    cult: v.object({
      load,
      /** Missing until the player has named it. */
      name: v.optional(v.string()),
      day: count,
      phase: v.picklist(["dawn", "morning", "afternoon", "dusk", "night"]),
      /** How much of the whole day has gone. */
      time: part,
      /** The bars at the top of the game's screen. Missing while the game does not show that bar yet. Full is good. */
      faith: v.optional(part),
      food: v.optional(part),
      health: v.optional(part),
      /** Only with winter, from the Woolhaven expansion. */
      warmth: v.optional(part),
      season: v.optional(v.picklist(["spring", "winter"])),
      beds: v.optional(count),
    }),

    /** Every living follower who belongs to the cult. */
    flock: v.object({ load, list: v.array(follower) }),

    /** What the cult owns, without what there is none of. In the game's order. */
    stores: v.object({ load, list: v.array(thing) }),

    /** {"active": false} at home. */
    crusade: v.variant("active", [
      v.object({ active: v.literal(false), load }),
      v.object({ active: v.literal(true), load, place: v.optional(v.string()), players: v.array(player) }),
    ]),

    /** The map of this crusade, as the game shows it between two places. No nodes: there is none now. */
    map: v.object({ load, nodes: v.array(node) }),

    /** Pictures copied from the running game into the mod's folder: name to file. */
    art: v.object({ stamp: v.string(), pics: v.record(v.string(), v.string()) }),
  },
});

export type Topic<K extends keyof typeof protocol.topics> = TopicData<typeof protocol, K>;
export type Follower = Topic<"flock">["list"][number];
export type Trouble = (typeof TROUBLES)[number];
export type Thing = Topic<"stores">["list"][number];
export type Crusade = Extract<Topic<"crusade">, { active: true }>;
export type Player = Crusade["players"][number];
export type MapNode = Topic<"map">["nodes"][number];
