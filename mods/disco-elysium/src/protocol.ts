import { defineProtocol, v } from "@mods/kit";

/** Goes up each time another save may be open: what the page has with another number belongs to another save. */
const save = v.number();
/** [now, most]. */
const meter = v.tuple([v.number(), v.number()]);
/** What something does, a line each, in the game's own words and language. */
const effects = v.array(v.string());

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. Leave a field out when it is unknown; never send 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection, and again whenever something in it changes. */
    hello: v.object({
      /** Version of the game side, the same as in companion.json. */
      exporter: v.string(),
      /** 1 connected, 2 the game's window is there, 3 the game can be read, 4 a save is being played. */
      stage: v.number(),
      /** What this version of the game does not have, or what kept failing: "topic: name". */
      off: v.array(v.string()),
      /** Three starts in a row ended within 20 seconds, so nothing is read. */
      brake: v.optional(v.boolean()),
      /** The game build, only when it is one the names were checked with. */
      game: v.optional(v.string()),
      /** Which build it is, known or not. */
      stamp: v.optional(v.string()),
      /** The longest time one reading has held the game up, in microseconds, and which one it was. */
      slowUs: v.optional(v.number()),
      slowWhat: v.optional(v.string()),
    }),
    /** What the strip shows. Read twice a second, sent on change. */
    now: v.object({
      /** play: a save is open, also in menus and conversations. menu: the title screen. loading: anything in between. */
      doing: v.picklist(["play", "menu", "loading"]),
      save,
      /** Day of the story, from 1. */
      day: v.optional(v.number()),
      /** Minutes since midnight, 0 to 1439. */
      minutes: v.optional(v.number()),
      /** In cents of a reál. */
      money: v.optional(v.number()),
      health: v.optional(meter),
      morale: v.optional(meter),
      level: v.optional(v.number()),
      /** Skill points not spent yet. */
      points: v.optional(v.number()),
    }),
    /** The character sheet. */
    sheet: v.object({
      save,
      /** Intellect, Psyche, Physique, Motorics; null for one that could not be read. */
      attributes: v.array(v.nullable(v.number())),
      /** The 24 skills in the order of src/data/skills.ts. One that could not be read is an empty object. */
      skills: v.array(
        v.object({
          /** The number on the game's character sheet. */
          value: v.optional(v.number()),
          /** What the attribute gives. */
          base: v.optional(v.number()),
          /** Skill points spent on it. */
          rank: v.optional(v.number()),
          signature: v.optional(v.boolean()),
          /**
           * What else changes it, now. Missing: could not be read; empty: nothing. Bonuses for wearing no shirt or for
           * empty hands are in the value but not in here.
           */
          because: v.optional(
            v.array(
              v.object({
                /** Added to the value, unless `part` is there; below 0 it takes away. */
                amount: v.number(),
                kind: v.picklist(["item", "thought", "drug", "damage", "signature", "other"]),
                /** Name of the item or thought, in the game's words. */
                name: v.optional(v.string()),
                /** Only for this one of the senses in Perception, and not in the value. */
                part: v.optional(v.picklist(["hearing", "sight", "smell", "taste"])),
              }),
            ),
          ),
        }),
      ),
    }),
    /** The journal: only tasks the player has been given. */
    tasks: v.object({
      save,
      list: v.array(
        v.object({
          /** The game's own name for it, never shown. */
          id: v.string(),
          name: v.string(),
          text: v.optional(v.string()),
          state: v.picklist(["open", "done", "cancelled"]),
          /** The journal marks it as one that will not wait: the task itself, or a step that is still open. */
          timed: v.optional(v.boolean()),
          /** When it was given. */
          day: v.optional(v.number()),
          minutes: v.optional(v.number()),
          steps: v.optional(v.array(v.object({ name: v.string(), done: v.boolean() }))),
        }),
      ),
    }),
    /** Thoughts the player has gained. Those still to be found are never sent. */
    thoughts: v.object({
      save,
      list: v.array(
        v.object({
          id: v.string(),
          name: v.string(),
          /** known: gained, not in the cabinet. cooking: being internalised. ready: just finished. fixed: internalised. */
          state: v.picklist(["known", "cooking", "ready", "fixed"]),
          /** Minutes of game time still to go, and in all. */
          left: v.optional(v.number()),
          total: v.optional(v.number()),
          /** What it does in this state. */
          effects: v.optional(effects),
        }),
      ),
    }),
    /** What is worn and held. */
    clothes: v.object({
      save,
      list: v.array(
        v.object({
          /** The game's name of the slot, such as HAT; see src/data/slots.ts. */
          slot: v.string(),
          id: v.string(),
          name: v.string(),
          effects: v.optional(effects),
        }),
      ),
    }),
  },
});
