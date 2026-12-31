import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
const goal = v.object({
  name: v.string(),
  text: v.optional(v.string()),
  /** Only for goals that count, such as 2 of 5. */
  done: v.optional(v.number()),
  of: v.optional(v.number()),
  /** It belongs to the goal before it that is no part itself. */
  part: v.boolean(),
  /** The one the game follows now. At most one in the list. */
  active: v.boolean(),
  /** The room it leads to, by its name in the game's files. */
  room: v.optional(v.string()),
  /** The game's own hint for it, once the game offers one. Behind the Hints switch. */
  hint: v.optional(v.string()),
});
/** Something with a name and a picture. `id` is its name in the game's files, which is also the name of its picture. */
const thing = { id: v.string(), name: v.string() };

/**
 * Everything the game side sends, and the only definition of it: the page's types, the fixture checks and game-src/game.c
 * all follow this file. Texts are the game's own, in the player's language. A field is left out when it is unknown.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the game side, the same as in companion.json. */
      exporter: v.string(),
      /** Which build of the game. Missing until it is recognised. */
      game: v.optional(v.string()),
    }),
    /** What works so far, in this order, for the Setup screen. */
    steps: v.object({
      /** The game runs and can be read. */
      attached: step,
      /** It is the build this mod knows. */
      build: step,
      /** The player was found, and the game's own list says where its values are. */
      player: step,
      place: step,
      weapons: step,
      genes: step,
      diaries: step,
      /** Reads and KB a second, and the slowest read in ms, over the last ten seconds. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
      /** Why something failed. */
      note: v.optional(v.string()),
    }),
    /** loading: someone was played a moment ago; the other topics stay. menu: nobody was played for half a minute. */
    status: v.object({ stage: v.picklist(["starting", "menu", "loading", "playing", "unsupported", "stopped"]) }),
    /** At most twice a second. */
    vitals: v.object({
      /** Points, rounded up: someone alive never has 0. */
      health: v.optional(v.number()),
      maxHealth: v.optional(v.number()),
      eve: v.optional(v.number()),
      maxEve: v.optional(v.number()),
      dollars: v.optional(v.number()),
      adam: v.optional(v.number()),
      /** First aid kits and EVE hypos that are carried. Missing while the bag can't be read. */
      kits: v.optional(v.number()),
      hypos: v.optional(v.number()),
    }),
    /** Where the player is, and what to do there. */
    place: v.object({
      /** The name of the level, as the game shows it. */
      title: v.optional(v.string()),
      /** Its name in the game's files: "1-Medical". */
      map: v.optional(v.string()),
      /** The room the player is in, by its name in the game's files. Its drawing in mapsPC.swf has the same name. */
      room: v.optional(v.string()),
      /** The part of the level that room belongs to, as the game shows it. */
      area: v.optional(v.string()),
      /** Rooms the player has been in. */
      seen: v.array(v.string()),
      /** Rooms of this level the player has not been in. Behind the Hints switch. */
      unseen: v.number(),
      /** Open goals the game shows by now, for this level or for any. Finished ones are not sent. */
      goals: v.array(goal),
    }),
    /** Only weapons the player holds, in the order the game keeps them. */
    weapons: v.object({
      list: v.array(
        v.object({
          ...thing,
          /** In the hand now. */
          held: v.boolean(),
          /** Rounds in the weapon. Missing for one that needs none. They are part of the counts below. */
          loaded: v.optional(v.number()),
          /** Kinds of ammunition the weapon takes, those not found yet among them: the page leaves these out. With all that is carried of each. `in`: what the weapon is loaded with. */
          ammo: v.array(v.object({ ...thing, n: v.number(), in: v.boolean() })),
        }),
      ),
    }),
    /** Plasmids and the three kinds of gene tonics. */
    genes: v.object({
      tracks: v.array(
        v.object({
          kind: v.picklist(["plasmid", "physical", "engineering", "combat"]),
          /** Places the player has opened. */
          slots: v.number(),
          worn: v.array(v.object({ ...thing, text: v.optional(v.string()) })),
          /** Owned, but not worn. */
          spare: v.array(v.object({ ...thing, text: v.optional(v.string()) })),
        }),
      ),
    }),
    /** Every audio diary and radio call received so far, the oldest first. Sent when all of them are read. */
    diaries: v.object({
      list: v.array(
        v.object({
          ...thing,
          kind: v.picklist(["diary", "radio"]),
          who: v.optional(v.string()),
          /** The name of the speaker's picture in sharedlibrary.swf. */
          face: v.optional(v.string()),
          /** Where it was found, and the date said on it. */
          place: v.optional(v.string()),
          date: v.optional(v.string()),
          text: v.string(),
        }),
      ),
    }),
  },
});
