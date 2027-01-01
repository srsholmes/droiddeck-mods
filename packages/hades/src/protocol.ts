import { defineProtocol, v } from "@mods/kit";

/**
 * What Hades and Hades II send. Both exporters follow this file; it is the only definition.
 * Ids are the game's own names, unchanged. An unknown value is left out, never sent as 0 or "".
 * On every connection: hello, rules, gods, then the latest context, run, doors, offer, boss.
 */
const id = v.pipe(v.string(), v.minLength(1));
const text = v.optional(v.string());
const number = v.optional(v.number());
const share = v.pipe(
  v.number(),
  v.transform((x) => Math.min(1, Math.max(0, x))),
);
const list = <S extends v.GenericSchema>(schema: S) => v.optional(v.array(schema), []);

/** A boon as the rules know it. */
const trait = v.object({
  /** Display name in the game's language. */
  name: text,
  /** God key without suffix, "Zeus". A Duo has `gods` instead. */
  god: text,
  gods: v.optional(v.array(id)),
  /** Melee, Secondary, Ranged, Rush, and Shout (Hades) or Mana, Spell (Hades II). Missing: takes no slot. */
  slot: text,
  /** "duo", "legendary", "elemental", or missing. */
  kind: text,
  /** The game's icon name as in its trait data, "Boon_Zeus_27". */
  icon: text,
  /** Hades II element: Air, Fire, Water, Earth, Aether. */
  el: text,
});

/**
 * The game's own lists. Met when OneOf has one held, or TwoOf two, or every list of OneFromEachSet one.
 * The game's Type label is left out: it is wrong for some boons.
 */
const requirement = v.object({
  OneOf: v.optional(v.array(id)),
  TwoOf: v.optional(v.array(id)),
  OneFromEachSet: v.optional(v.array(v.array(id))),
});

const held = v.object({
  id,
  /** The word the game shows: Common, Rare, Epic, Heroic, Legendary, Duo, Perfect, Infusion. Missing when it shows none, as for the gifts of Echo. */
  rarity: text,
  /** Missing: 1. */
  level: number,
  slot: text,
  /** Only for what the rules do not know: hammers, keepsakes. */
  name: text,
  icon: text,
});

/** One reward on a door, as the game draws it. */
const reward = v.object({
  /** The game's reward type: Boon, WeaponUpgrade, StackUpgrade, MaxHealthDrop, Shop. */
  reward: text,
  god: text,
  name: text,
  icon: text,
});

const exit = v.object({
  id: v.pipe(v.union([v.string(), v.number()]), v.transform(String)),
  ...reward.entries,
  /** The door shows a question mark: no reward, god, name or icon is sent. */
  hidden: v.optional(v.boolean(), false),
  /**
   * boss, miniboss, shop, story, rest, challenge, chaos, or a way without a reward: exit (on), back (to the room before),
   * city (back to the middle of Ephyra), side (a side room).
   */
  kind: text,
  /** A skull beside the reward. */
  elite: v.optional(v.boolean(), false),
  /** More rewards on the same door: two gods, or the cages of the Mourning Fields. */
  also: list(reward),
  /** Where the door is in the room, in the game's own units: x to the right, y down the screen. Missing when unknown. */
  x: number,
  y: number,
});

const option = v.object({
  id,
  name: text,
  rarity: text,
  slot: text,
  icon: text,
  /** Id of the held boon this one takes the place of. */
  replaces: text,
  /** For a Pom: level now and after. */
  oldLevel: number,
  level: number,
  /** Shown, but cannot be chosen. */
  blocked: v.optional(v.boolean(), false),
  /** Chaos: the curse that comes first. */
  curse: text,
  curseName: text,
  /** What that curse does and for how long, when it can be read: "34% more foes for 4 encounters". */
  curseText: text,
  /** What is left when the curse is over, when it can be read: "+35% Attack damage". */
  blessingText: text,
});

const bossState = v.object({
  /** The game's enemy id: "Harpy" is Megaera. In a fight with one bar for a whole group, the first of them. */
  id,
  /** As on the game's health bar. */
  name: text,
  short: text,
  hp: number,
  maxHp: number,
  /** Health left, 0 to 1. */
  frac: share,
  /** 1-based, only when the game counts health bars itself. */
  phase: number,
  phases: number,
  /** Health shares, high to low, where the fight changes. Read from the live enemy, so difficulty is included. */
  marks: v.optional(
    v.pipe(
      v.array(v.number()),
      v.transform((m) => m.filter((x) => x > 0 && x < 1).sort((a, b) => b - a)),
    ),
    [],
  ),
  immune: v.optional(v.boolean(), false),
});

/** What the page can ask the game to hide on its own screen. The game side knows these words and no others. */
const part = v.picklist(["money", "boons", "health"]);
export type Part = v.InferOutput<typeof part>;

export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      game: v.picklist(["hades", "hades2"]),
      /** Our version. */
      exporter: v.string(),
      /** Steam build of the installed game, when it can be read. */
      build: text,
      /** Steam build the exporter was written against. */
      tested: text,
      /** "stopped" after three failures in a row; "unsupported" when the scripts are not the ones we know. */
      state: v.picklist(["ok", "stopped", "unsupported"]),
      reason: text,
      lang: text,
    }),
    /** Every boon and what it needs, read from the running game. One long line, up to about 100 KB, once per game start. */
    rules: v.object({ traits: v.record(v.string(), trait), req: v.record(v.string(), requirement) }),
    /** Unmet gods and their boons are never shown. */
    gods: v.object({ gods: v.record(v.string(), v.object({ name: text, met: v.optional(v.boolean()) })) }),
    context: v.object({
      /** "house" is between runs: the House of Hades, or the Crossroads. */
      where: v.picklist(["menu", "house", "run"]),
      /** Hades only: Hades II cannot tell, and falls silent instead. */
      paused: v.optional(v.boolean(), false),
      /** The game's name of the open menu, "TraitTrayScreen" for its boon list. */
      screen: text,
      /** What is really hidden on the game's own screen now. Missing: nothing. */
      hidden: v.optional(v.array(v.string())),
    }),
    /** At most twice a second. {"active": false} between runs. */
    run: v.object({
      active: v.boolean(),
      hp: number,
      maxHp: number,
      /** Hades II: a boon hides the player's health, also on the game's own screen. Then hp and maxHp are missing. */
      hpHidden: v.optional(v.boolean()),
      armor: number,
      /** Hades II. */
      mana: number,
      maxMana: number,
      /** Hades II: Hex charge 0 to 1. Missing without a Hex. */
      hex: v.optional(share),
      /** Hades: Call gauge 0 to 1. Missing without a Call. */
      call: v.optional(share),
      /** Death Defiances left and at most. */
      lives: number,
      maxLives: number,
      gold: number,
      /** The game's region id: "Tartarus" (Hades), "F" (Hades II). */
      biome: text,
      biomeName: text,
      /** Chambers so far. */
      depth: number,
      room: text,
      weapon: text,
      weaponName: text,
      aspect: text,
      aspectName: text,
      keepsake: text,
      /** Visible boons, hammers and keepsakes in the order gained. */
      traits: list(held),
      /** Gods met in this run, Hermes and Chaos included. A god stays met when the boon is gone. */
      gods: list(id),
      /** How many gods a run may have, when it is not 4. */
      maxGods: number,
      /** Hades II: boons pinned in the game. */
      pins: list(id),
      /** The game's own answer for Duo and Legendary boons whose requirements are met. */
      eligible: v.optional(v.record(v.string(), v.boolean()), {}),
      /** The boss at the end of this region, only when the game has chosen it and the player has met it before. */
      nextBoss: text,
      /** It will be the harder version, so what the guide says of its health, marks and moves does not hold. */
      nextBossHarder: v.optional(v.boolean()),
      rerolls: number,
    }),
    /** Open exits, left to right. Only what the player can see on the door. `me`: where the player stands, sent in places with many doors. */
    doors: v.object({ exits: list(exit), me: v.optional(v.object({ x: v.number(), y: v.number() })) }),
    offer: v.object({
      open: v.boolean(),
      source: text,
      /** boon, hammer, pom, chaos, other. */
      kind: text,
      god: text,
      name: text,
      /** Top to bottom as on the screen. */
      options: list(option),
      rerolls: number,
    }),
    /** At most twice a second, most important first. Empty when the fight is over. */
    boss: v.object({ list: list(bossState) }),
  },
  commands: {
    /** All that is to be hidden, every time; an empty list shows everything. The game side forgets it after 15 seconds of silence. */
    hide: v.object({ parts: v.array(part) }),
  },
});

type Topics = typeof protocol.topics;
type Out<K extends keyof Topics> = v.InferOutput<Topics[K]>;
export type Hello = Out<"hello">;
export type Rules = Out<"rules"> & Out<"gods">;
export type Context = Out<"context">;
export type Run = Out<"run">;
export type Doors = Out<"doors">;
export type Offer = Out<"offer">;
export type Boss = Out<"boss">;
export type Trait = v.InferOutput<typeof trait>;
export type Requirement = v.InferOutput<typeof requirement>;
export type Held = v.InferOutput<typeof held>;
export type Exit = v.InferOutput<typeof exit>;
export type Option = v.InferOutput<typeof option>;
export type BossState = v.InferOutput<typeof bossState>;
/** A lookup by the game's own id. Unknown ids are normal: a new boon after a game update. */
export type ById<T> = Record<string, T | undefined>;
