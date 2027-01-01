import { defineProtocol, v } from "@mods/kit";

const int = v.pipe(v.number(), v.integer());
const id = v.pipe(int, v.minValue(1));
const amount = v.pipe(int, v.minValue(0));
const percent = v.pipe(int, v.minValue(0), v.maxValue(100));
const bits = v.pipe(v.string(), v.regex(/^([0-9a-f]{8})*$/));

/**
 * Everything the game part (game-src/reader.c) sends. Read only: there are no commands.
 * Ids are the game's own, from its master tables; names and pictures are looked up in the player's files.
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First on every connection, and again whenever something in it changes. */
    hello: v.object({
      /** Version of the DLL. */
      mod: v.string(),
      /** 1 DLL connected, 2 the game's window found, 3 the game's data found, 4 a save is loaded. */
      stage: v.pipe(int, v.minValue(1), v.maxValue(4)),
      /** Missing for good in this version of the game, as "topic: what was not found". */
      off: v.array(v.string()),
      /** True when the DLL switched itself off because the game closed early three times in a row. */
      brake: v.optional(v.boolean()),
      /** The name this version of the game lacks and nothing can be read without. Missing: none known. */
      unsupported: v.optional(v.string()),
      /** True once reading failed three times in a row, or could not start, and is off until the next start. The other topics are then empty. */
      stopped: v.optional(v.boolean()),
      /** Slowest read so far, in microseconds. */
      slowUs: v.optional(amount),
    }),

    /** The game's bundle files the page can use: name without "_assets_all_<hash>.bundle" to hash. Once per connection. */
    files: v.object({ aa: v.record(v.string(), v.string()) }),

    /** Where the party is. Missing map: no save loaded. */
    place: v.object({
      /** map.csv id. */
      map: v.optional(id),
      /** The tile the leader stands on, from the top left. Missing when the game does not say. */
      x: v.optional(amount),
      y: v.optional(amount),
    }),

    /** The active party, in the order of the game's menu. Empty: no save loaded. */
    party: v.object({
      members: v.array(
        v.object({
          /** character_status.csv id; also the number of the portrait. */
          id,
          /** The player's own name for this character. */
          name: v.optional(v.string()),
          level: v.optional(id),
          hp: v.optional(amount),
          maxHp: v.optional(amount),
          mp: v.optional(amount),
          maxMp: v.optional(amount),
          /** True while riding Magitek armour in a fight. Its command and skills are listed without the armour too. */
          armour: v.optional(v.boolean()),
          /** content.csv id of the esper worn. Missing: none. */
          esper: v.optional(id),
          /** Battle commands, command.csv ids. */
          commands: v.optional(v.array(id)),
          /** [content.csv id of a spell or skill, percent learned]. 100 is learned. */
          skills: v.optional(v.array(v.tuple([id, percent]))),
        }),
      ),
    }),

    /** Items owned, as [content.csv id, count]. */
    bag: v.object({ items: v.array(v.tuple([id, amount])) }),

    /** Story and treasure bits, 1024 each, as 32-bit words of 8 hex digits; bit 0 is the lowest bit of the first word. Empty: not known any more. */
    flags: v.object({ story: bits, treasure: bits }),

    /** The running fight. on: false when there is none; the rest is then missing. */
    battle: v.object({
      on: v.boolean(),
      /** monster_party.csv id: gives the backdrop. */
      party: v.optional(id),
      enemies: v.optional(
        v.array(
          v.object({
            /** The game's number for this one enemy; two of a kind differ. */
            uid: int,
            /** monster.csv id. */
            id,
            hp: v.optional(amount),
            maxHp: v.optional(amount),
            /** [element 1-8, kind]: kind 1/401 weak, 2/402 half, 3 immune, 4 absorbs. Missing: not known. */
            res: v.optional(v.array(v.tuple([id, int]))),
            /** True while nobody can aim at it: in its shell, or not on stage yet. Missing: in reach, or not known. */
            hidden: v.optional(v.boolean()),
            /** True once something was stolen from it. Missing: not known. */
            robbed: v.optional(v.boolean()),
          }),
        ),
      ),
    }),
  },
});
