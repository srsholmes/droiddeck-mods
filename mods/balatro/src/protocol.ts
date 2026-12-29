import { defineProtocol, v, type TopicData } from "@mods/kit";

const count = v.pipe(v.number(), v.integer(), v.minValue(0));

/** A playing card. rank: 2 to 14, 11 is the jack and 14 the ace. A stone card has neither rank nor suit. `hidden`: it lies face down. */
const card = v.object({
  rank: v.optional(v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(14))),
  suit: v.optional(v.picklist(["S", "H", "C", "D"])),
  stone: v.optional(v.literal(true)),
  hidden: v.optional(v.literal(true)),
});

/** One thing that counted, in the game's order. */
const step = v.object({
  /** Joker or consumable, in the player's language. */
  who: v.optional(v.string()),
  /** The game's key of the joker, such as "j_joker". */
  joker: v.optional(v.string()),
  /** Or the playing card. */
  card: v.optional(card),
  chips: v.optional(v.number()),
  mult: v.optional(v.number()),
  /** Mult times this. */
  times: v.optional(v.number()),
  money: v.optional(v.number()),
  /** Something else, in the game's own words, such as "Again!". */
  text: v.optional(v.string()),
  /** The card is debuffed and adds nothing. */
  off: v.optional(v.literal(true)),
  /** Only happens when a roll is won. */
  chance: v.optional(v.literal(true)),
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
      /** Version of the game, such as "1.0.1o-FULL". Missing until it is known. */
      game: v.optional(v.string()),
    }),
    /** How far the game side got. score: false when the calculator was turned off after errors. */
    status: v.object({ stage: v.picklist(["menu", "playing", "unsupported"]), score: v.optional(v.boolean()) }),
    /** The run. {"active": false} outside one. */
    table: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        place: v.picklist(["hand", "scoring", "shop", "blinds", "won", "over", "pack", "other"]),
        /** The blind you play, its score to beat, and a boss's rule. Missing between blinds. */
        blind: v.optional(v.string()),
        need: v.optional(v.number()),
        rule: v.optional(v.string()),
        /** Scored so far in this blind. */
        have: v.optional(v.number()),
        /** Can be below 0 with Credit Card. */
        money: v.optional(v.number()),
        ante: v.optional(v.number()),
        round: v.optional(count),
        hands: v.optional(count),
        discards: v.optional(count),
        /** What the last hand really scored. right: whether it was what the page said; missing when that could not be known. */
        last: v.optional(v.object({ score: v.number(), right: v.optional(v.boolean()) })),
      }),
    ]),
    /** What the selected cards score. `cards` is empty with nothing selected. */
    score: v.object({
      cards: v.array(card),
      /** The poker hand in the player's language, and its level. */
      hand: v.optional(v.string()),
      level: v.optional(v.number()),
      /** Scored in this blind before this hand. The table's own `have` already goes up while the hand is counted. */
      have: v.optional(v.number()),
      /** With every roll of chance lost, and with every roll won. The same without chance. */
      low: v.optional(v.number()),
      high: v.optional(v.number()),
      /** The chips and mult behind `high`; those behind `low` only when they differ. */
      chips: v.optional(v.number()),
      mult: v.optional(v.number()),
      lowChips: v.optional(v.number()),
      lowMult: v.optional(v.number()),
      /** More than the game can count: it shows "naneinf". */
      endless: v.optional(v.literal(true)),
      /** Dollars earned while it is counted, with every roll lost and won. */
      money: v.optional(v.number()),
      moneyHigh: v.optional(v.number()),
      /** hidden: a selected card or a joker lies face down. forbidden: the boss does not let this hand score. failed: an error, in the log. */
      why: v.optional(v.picklist(["hidden", "forbidden", "failed"])),
      /** Some cards you hold lie face down. They are not counted. */
      unseen: v.optional(v.literal(true)),
      /** The Hook throws away two cards you hold first, and nobody knows which. */
      hook: v.optional(v.literal(true)),
      steps: v.optional(v.array(step)),
      /** Steps left out because there were too many. */
      more: v.optional(count),
    }),
    /** The poker hands you know, best first. */
    hands: v.object({
      list: v.array(v.object({ key: v.string(), name: v.string(), level: v.number(), chips: v.number(), mult: v.number(), played: v.optional(count) })),
    }),
    /** What is still in the deck. A card dealt face down counts as still in it. ranks: how many of 2 to ace. */
    deck: v.object({
      left: count,
      total: count,
      stones: v.optional(count),
      suits: v.array(v.object({ suit: v.picklist(["S", "H", "C", "D"]), ranks: v.pipe(v.array(count), v.length(13)) })),
    }),
  },
});

type Protocol = typeof protocol;
export type Hello = TopicData<Protocol, "hello">;
export type Table = Extract<TopicData<Protocol, "table">, { active: true }>;
export type Score = TopicData<Protocol, "score">;
export type Step = NonNullable<Score["steps"]>[number];
export type Card = Score["cards"][number];
export type Hand = TopicData<Protocol, "hands">["list"][number];
export type Deck = TopicData<Protocol, "deck">;
