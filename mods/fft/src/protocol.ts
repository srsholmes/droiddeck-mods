import { defineProtocol, v } from "@mods/kit";

/**
 * Everything FFTDS.exe sends (game-src/game.c), and the only definition of it. A field that is not
 * known is left out; it is never 0 or "". Every message is the full state of its topic.
 */

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const byte = v.pipe(count, v.maxValue(255));
const percent = v.pipe(count, v.maxValue(100));
/** "waiting": not reached yet. "failed": tried and could not. */
const step = v.picklist(["waiting", "ok", "failed"]);
const element = v.picklist([
  "fire",
  "lightning",
  "ice",
  "wind",
  "earth",
  "water",
  "holy",
  "dark",
]);
export const STATUSES = [
  "crystal",
  "ko",
  "undead",
  "charging",
  "jumping",
  "defending",
  "performing",
  "stone",
  "traitor",
  "blind",
  "confused",
  "silenced",
  "vampire",
  "chest",
  "oil",
  "floating",
  "reraise",
  "invisible",
  "berserk",
  "chicken",
  "toad",
  "critical",
  "poison",
  "regen",
  "protect",
  "shell",
  "haste",
  "slow",
  "stop",
  "wall",
  "faith",
  "atheist",
  "charm",
  "sleep",
  "immobile",
  "disabled",
  "reflect",
  "doom",
] as const;
const status = v.picklist(STATUSES);
const gender = v.picklist(["male", "female", "monster"]);
/** 0 Aries, 1 Taurus ... 11 Pisces, 12 Serpentarius. */
const sign = v.pipe(count, v.maxValue(12));
/** The game's place for a unit, 0-20. Used again after a battle, so page state is kept by slot and `who`. */
const slot = v.pipe(count, v.maxValue(20));

const unit = v.object({
  slot,
  /** The game's number for the character; generic soldiers and monsters share theirs. */
  who: byte,
  /** Number for topic names' people. Missing when the game gives none. */
  name: v.optional(count),
  /** The game's job number: 0x4A-0x5D are src/data/jobs.ts, 0x5E and up are monsters. */
  job: byte,
  side: v.picklist(["ally", "enemy"]),
  /** You give this unit its orders. Guests on your side have false. */
  yours: v.boolean(),
  gender: v.optional(gender),
  sign: v.optional(sign),
  level: byte,
  hp: count,
  maxHp: count,
  mp: count,
  maxMp: count,
  /** Added to ct every tick; the game acts at 100. */
  speed: byte,
  ct: byte,
  /** The game has marked it to act next, whatever its ct. */
  next: v.optional(v.literal(true)),
  status: v.array(status),
  /** Percent it can evade with. right and left are shields, parryRight and parryLeft weapons, which count only when `parry` is true. */
  evade: v.object({
    body: percent,
    accessory: percent,
    right: percent,
    left: percent,
    parryRight: percent,
    parryLeft: percent,
    parry: v.boolean(),
  }),
  /** Its own attacks can't be evaded. */
  sure: v.boolean(),
  absorbs: v.array(element),
  cancels: v.array(element),
  halves: v.array(element),
  weak: v.array(element),
  /** Item numbers for topic names: head, body, accessory, then the hands. Empty places are left out. */
  wears: v.array(count),
  /** A spell on its way: the game's ability number and the ticks until it lands. */
  casting: v.optional(v.object({ ability: v.optional(count), ticks: byte })),
});

export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. build: the one build of FFT_enhanced.exe this helper knows. */
    hello: v.object({ exporter: v.string(), build: v.string() }),
    /** How far the first test got; drawn on the Setup page and written to FFTDS.log too. */
    steps: v.object({
      /** The game was found and opened for reading. */
      attached: step,
      /** It is the known build and all code patterns were found and agree. Nothing is read when not. */
      build: step,
      /** Your characters were read. */
      party: step,
      /** A battle was read. */
      battle: step,
      /** Names were read from the game's archive. */
      names: step,
      /** Reads a second, KB a second and the slowest read in ms, over the last 10 seconds. */
      calls: v.optional(count),
      kb: v.optional(count),
      slowest: v.optional(count),
      /** Why a step failed or the reading stopped, in plain words. */
      note: v.optional(v.string()),
    }),
    /** "starting": the game is up and is left alone for 10 seconds. "title": no characters loaded. "classic": the other version of the game. */
    scene: v.object({
      at: v.picklist([
        "launcher",
        "starting",
        "title",
        "world",
        "battle",
        "classic",
        "unsupported",
        "stopped",
      ]),
    }),
    /** Names in the game's language, keyed by the game's numbers. Sent once; missing groups could not be read. */
    names: v.object({
      jobs: v.optional(v.record(v.string(), v.string())),
      abilities: v.optional(v.record(v.string(), v.string())),
      items: v.optional(v.record(v.string(), v.string())),
      people: v.optional(v.record(v.string(), v.string())),
    }),
    battle: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        units: v.array(unit),
        /** Whose turn it is. Missing between turns. */
        acting: v.optional(slot),
        /** Seconds since anything in the battle changed, in steps of 30. From 90 the page says the fight may be over. */
        quiet: v.optional(count),
      }),
    ]),
    /** Everyone in your roster, in the game's order. At most once every 2 seconds. */
    party: v.object({
      gil: v.optional(count),
      members: v.array(
        v.object({
          /** Place in the roster, 0-49. */
          place: v.pipe(count, v.maxValue(49)),
          who: byte,
          name: v.optional(count),
          job: byte,
          gender: v.optional(gender),
          sign: v.optional(sign),
          level: byte,
          brave: percent,
          faith: percent,
          /** Per job of src/data/jobs.ts: JP to spend, JP ever earned, and the learned places as 24 bits, first place highest. Monsters have none. */
          jobs: v.optional(
            v.array(v.object({ jp: count, total: count, learned: count })),
          ),
        }),
      ),
    }),
  },
});

type Battle = v.InferOutput<(typeof protocol)["topics"]["battle"]>;
export type Fight = Extract<Battle, { active: true }>;
export type Unit = v.InferOutput<typeof unit>;
export type Element = v.InferOutput<typeof element>;
export type Status = v.InferOutput<typeof status>;
export type Member = v.InferOutput<
  (typeof protocol)["topics"]["party"]
>["members"][number];
export type Names = v.InferOutput<(typeof protocol)["topics"]["names"]>;
export type Steps = v.InferOutput<(typeof protocol)["topics"]["steps"]>;
