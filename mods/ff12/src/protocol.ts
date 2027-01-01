import { defineProtocol, v } from "@mods/kit";

/**
 * Everything FF12DS.exe sends (game-src/game.c), and the only definition of it. A field that is not known is left out;
 * it is never 0 or "". Every message is the full state of its topic. Names and texts are not sent: the page reads them
 * from the player's own files (topic art).
 */

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const word = v.pipe(count, v.maxValue(0xffff));
const byte = v.pipe(count, v.maxValue(0xff));
const hex = (bytes: number) => v.pipe(v.string(), v.regex(/^[0-9a-f]*$/), v.length(2 * bytes));
/** "waiting": not reached yet. "failed": tried and could not. */
const step = v.picklist(["waiting", "ok", "failed"]);
/** 0 Vaan, 1 Ashe, 2 Fran, 3 Balthier, 4 Basch, 5 Penelo; guests from 6. */
const person = v.pipe(count, v.maxValue(0x27));

export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. build: the one build of FFXII_TZA.exe this helper knows. */
    hello: v.object({ exporter: v.string(), build: v.string() }),
    /** How far it got; drawn on Setup and written to FF12DS.log too. */
    steps: v.object({
      /** FFXII_TZA.exe was found and opened for reading. */
      attached: step,
      /** It is the build whose addresses we know. Nothing is read when it is not. */
      build: step,
      /** A save was loaded and the party read. */
      save: step,
      /** The game's own map gave a position. */
      position: step,
      /** The record of explored ground was read. */
      explored: step,
      /** Reads a second, KB a second and the slowest read in ms, over the last 10 seconds. */
      calls: v.optional(count),
      kb: v.optional(count),
      slowest: v.optional(count),
      /** Why the failed steps failed, or why the reading stopped, in plain words. */
      note: v.optional(v.string()),
    }),
    /** Where the game is. "starting": it is up and left alone for 10 seconds. "stopped": reading was given up; steps.note says why. */
    scene: v.object({
      at: v.picklist(["waiting", "starting", "title", "field", "unsupported", "stopped"]),
    }),
    /** The pieces of the player's own archive copied to x64/FF12DS/cache/<name>.bin. A file may be read once it is in ready. missing: pieces of core the archive does not have. */
    art: v.object({
      state: v.picklist(["waiting", "copying", "ready", "failed"]),
      ready: v.array(v.string()),
      missing: v.array(v.string()),
    }),
    /** Where the player is, twice a second. */
    here: v.object({
      /** The game's number of the area, the key of its name and its map. */
      map: count,
      /** The area's place in the record of explored ground. Missing when the game keeps none for it. */
      slot: v.optional(count),
      /** On the area's sheet, in the game's units; 4 pixels of the sheet are one. Missing while the game's own map is not working. */
      x: v.optional(v.number()),
      z: v.optional(v.number()),
      /** The sheet's corner as the game has it: the page shows the position only when its own sheet says nearly the same. */
      ox: v.optional(v.number()),
      oz: v.optional(v.number()),
    }),
    /** Explored ground of every area, as the save keeps it: [slot, 32 bytes, a bit for each tile of 64 pixels]. Areas never seen are left out. */
    seen: v.object({ areas: v.array(v.tuple([count, hex(32)])) }),
    /** What was explored since entering the area; the save learns it only when you leave. */
    fresh: v.object({
      map: count,
      width: count,
      height: count,
      tiles: hex(32),
    }),
    /** What gates the game's symbols, exits and the line about where to go. */
    story: v.object({
      /** 512 switches. */
      flags: hex(64),
      /** The story's counter, compared as a signed number. Missing for a moment while an area loads. */
      scenario: v.optional(word),
      /** The exit the story points to, -1 for none. */
      exit: v.optional(v.pipe(v.number(), v.integer())),
    }),
    /** Everyone with you: the ones on the field first, in the order of their slots, then the ones who wait. */
    party: v.object({
      members: v.array(
        v.object({
          id: person,
          field: v.boolean(),
          leader: v.optional(v.literal(true)),
          level: v.optional(v.pipe(count, v.minValue(1), v.maxValue(99))),
          /** Both or none. */
          hp: v.optional(count),
          maxHp: v.optional(count),
          mp: v.optional(count),
          maxMp: v.optional(count),
          /** A bit for each status, in the game's order; see src/data/statuses.ts. */
          status: count,
        }),
      ),
    }),
    /** The enemies the party is about to act on, the leader's first. Empty when there are none. */
    target: v.object({
      foes: v.array(
        v.object({
          /** Another number is another enemy, also with the same health. */
          handle: count,
          hp: count,
          maxHp: count,
          level: v.optional(count),
          /** A bit for each element: fire, lightning, ice, earth, water, wind, holy, dark. */
          weak: byte,
          absorb: byte,
          half: byte,
          immune: byte,
          /** Who aims at it. */
          by: v.array(person),
        }),
      ),
    }),
    /** Everyone's three sets, as the game's Gambits menu stored them when it was last closed. */
    gambits: v.object({
      members: v.array(
        v.object({
          id: person,
          /** The set in use, 0 to 2. */
          active: v.optional(v.pipe(count, v.maxValue(2))),
          sets: v.array(
            v.object({
              lines: v.array(
                v.object({
                  slot: v.pipe(count, v.maxValue(11)),
                  on: v.boolean(),
                  when: word,
                  act: word,
                }),
              ),
            }),
          ),
        }),
      ),
    }),
    /** Jobs, licences and gear. */
    build: v.object({
      members: v.array(
        v.object({
          id: person,
          /** In the party by now. Counts for licences only one person may have. */
          joined: v.boolean(),
          /** One or two licence boards, 0 to 11. */
          jobs: v.array(v.pipe(count, v.maxValue(11))),
          lp: count,
          /** A bit for each licence. */
          licences: hex(46),
          /** Weapon, shield or ammunition, head, body, accessory; null for an empty place. */
          gear: v.array(v.nullable(word)),
        }),
      ),
      /** How many of each item gambits can use, by item number. */
      items: v.array(count),
      /** Key items, a bit each. Espers and the second board are among them. */
      keys: hex(8),
    }),
    /** The game's table of licences, as loaded: [cost, type, rule, what it grants ...]. */
    licences: v.object({ nodes: v.array(v.array(word)) }),
    /** The hunt journal. */
    quests: v.object({
      /** A bit for each quest the journal lists. */
      listed: hex(32),
      /** The quest the first stage is about. */
      first: count,
      stages: hex(45),
    }),
  },
  commands: {},
});
