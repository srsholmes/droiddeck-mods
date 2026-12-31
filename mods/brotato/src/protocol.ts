import { defineProtocol, v } from "@mods/kit";

/** A picture in the player's own copy of the game: the file it was made from, "items/stats/armor.png". */
const picture = v.optional(v.string());
/** 0 common, 1 uncommon, 2 rare, 3 legendary. */
const tier = v.optional(v.number());
/** The game's own words in the player's language, with its markup: "[color=#00ff00]+3[/color] Crust". Lines are split by \n. */
const words = v.string();

/** What every item, weapon and level-up has. */
const thing = {
  name: v.string(),
  tier,
  icon: picture,
  /** Changed by the content of a DLC. Missing when not. */
  cursed: v.optional(v.boolean()),
  meca: v.optional(v.boolean()),
  mutant: v.optional(v.boolean()),
};

const change = v.object({
  /** The game's name for the stat, "stat_armor". */
  key: v.string(),
  name: v.string(),
  /** Only the stats of the game's main list: the page may show it in place of the name. */
  icon: picture,
  /** Whole numbers as the game shows them, before and after taking the offer. */
  now: v.number(),
  after: v.number(),
  /** Less of it is better, as the game counts it: prices, the speed and damage of enemies. Not how many there are. */
  less: v.optional(v.boolean()),
});

const offer = v.object({
  ...thing,
  /** In the shop. In max HP instead of materials when `paysHp`. */
  price: v.optional(v.number()),
  /** Only a crate: the materials for recycling it. */
  recycle: v.optional(v.number()),
  locked: v.optional(v.boolean()),
  /** The game's cursor is on it. */
  focus: v.optional(v.boolean()),
  /** Stats that it adds to directly. What grows from that in turn is not in it, nor what the game has a sentence for. */
  changes: v.array(change),
  /** Everything else it does. */
  text: v.optional(words),
  /** Buying it gives it this many times. Missing when once. */
  copies: v.optional(v.number()),
  /** Only items: how many the player has, and may have. `most` is missing without a limit. */
  owned: v.optional(v.number()),
  most: v.optional(v.number()),
  weapon: v.optional(v.boolean()),
  /** Only weapons: damage, speed and so on, with the player's stats counted in. */
  stats: v.optional(words),
  /** Only weapons: a free slot, no slot but it combines with one you have, or neither. */
  room: v.optional(v.picklist(["slot", "combines", "none"])),
  /** Only weapons: you have another one that it combines with. */
  pair: v.optional(v.boolean()),
  /** Only weapons with a slot: weapons that count for a set, before and after. `most` is where its bonuses end. */
  sets: v.optional(v.array(v.object({ name: v.string(), now: v.number(), after: v.number(), most: v.number() }))),
});

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. Leave a field out when it is unknown; never send 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the game side, the same as in companion.json. */
      exporter: v.string(),
      /** Version of the game, "1.2.0.7". Missing until it is known. */
      game: v.optional(v.string()),
    }),
    /** How far the game side got. `off` names the parts that failed three times in a row and are not read any more. */
    status: v.object({
      stage: v.picklist(["starting", "menu", "playing", "unsupported"]),
      off: v.optional(v.array(v.picklist(["run", "offers", "stats", "build"]))),
    }),
    /** The first player's run. {"active": false} between runs. */
    run: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** "choice" is a level-up or a crate after the wave, and the moments between them. */
        phase: v.picklist(["wave", "choice", "shop"]),
        /** The wave being played, in the shop the next one. */
        wave: v.optional(v.number()),
        /** How many there are without endless mode. */
        waves: v.optional(v.number()),
        endless: v.optional(v.boolean()),
        /** Whole seconds until the wave ends. Only while it runs. */
        left: v.optional(v.number()),
        level: v.optional(v.number()),
        xp: v.optional(v.number()),
        xpNext: v.optional(v.number()),
        hp: v.optional(v.number()),
        maxHp: v.optional(v.number()),
        materials: v.optional(v.number()),
        /** More than one player; this is still the first one. */
        coop: v.optional(v.boolean()),
        character: v.optional(v.object({ name: v.string(), icon: picture })),
      }),
    ]),
    /** What the player can take now, in the order of the game's screen. */
    offers: v.object({
      kind: v.picklist(["none", "shop", "level", "crate"]),
      list: v.array(v.union([v.object({ gone: v.literal(true) }), offer])),
      /** Price of a reroll, 0 when free. */
      reroll: v.optional(v.number()),
      /** The character pays with max HP. */
      paysHp: v.optional(v.boolean()),
      /** The level just reached. */
      level: v.optional(v.number()),
      /** Level-ups or crates left, with this one: 1 for the last. */
      more: v.optional(v.number()),
    }),
    stats: v.object({
      /** The game's 16, then curse and evolution when their DLC is on. */
      primary: v.array(
        v.object({
          key: v.string(),
          name: v.string(),
          value: v.optional(v.number()),
          /** Only when the game shows a limit next to the value. */
          cap: v.optional(v.number()),
          icon: picture,
          /** The game's sentence about it at this value. */
          info: v.optional(words),
        }),
      ),
      secondary: v.array(v.object({ key: v.string(), name: v.string(), value: v.number(), less: v.optional(v.boolean()) })),
    }),
    build: v.object({
      /** `text` comes a moment later than the rest. */
      weapons: v.array(v.object({ ...thing, sets: v.optional(v.array(v.string())), text: v.optional(words) })),
      slots: v.optional(v.number()),
      sets: v.array(
        v.object({
          name: v.string(),
          /** Weapons that count for it. Two bring the first bonus. */
          count: v.number(),
          most: v.number(),
          now: v.optional(v.array(words)),
          next: v.optional(v.object({ count: v.number(), lines: v.array(words) })),
        }),
      ),
      /** The newest first, equal ones together. Without the character. */
      items: v.array(v.object({ ...thing, count: v.number(), text: v.optional(words) })),
    }),
  },
});
