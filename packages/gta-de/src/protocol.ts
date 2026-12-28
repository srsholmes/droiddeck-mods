import { defineProtocol, v } from "@mods/kit";

/** Metres in the game's own axes: x to the east, y to the north, z up. */
const metres = v.number();
const step = v.picklist(["waiting", "ready", "failed"]);

export const topics = {
  /** The helper and what it found in the player's program file. Sent again once the file was looked through. */
  hello: v.object({
    game: v.picklist(["gta-sa", "gta-vc", "gta-3"]),
    helper: v.string(),
    /** Version of the game's program, such as "1.0.113.21181". Missing until it was looked through. */
    build: v.optional(v.string()),
    /** Places that were not found in this build or could not be read; what depends on them is missing from the other messages. */
    missing: v.array(v.string()),
  }),
  /** How far it got. Sent on every change. */
  stage: v.object({
    /** launcher: the game is not running yet. starting: it runs and is left alone for 15 s. menu: no player in a
     * world (menus, loading). stopped and unsupported: nothing is read any more, `why` says why. */
    at: v.picklist(["launcher", "starting", "menu", "playing", "stopped", "unsupported"]),
    why: v.optional(v.string()),
    /** Cost of the reading over the last half minute: reads a second, KB a second, slowest read in ms. */
    calls: v.optional(v.number()),
    kb: v.optional(v.number()),
    slowest: v.optional(v.number()),
  }),
  /** map.bin and art.bin, made from the player's own files next to the helper. */
  files: v.object({
    map: step,
    art: step,
    mapWhy: v.optional(v.string()),
    artWhy: v.optional(v.string()),
    /** Changes when the files do. */
    stamp: v.optional(v.number()),
  }),
  /** Twice a second at most. Missing while no player is in a world. */
  player: v.object({
    x: metres,
    y: metres,
    z: metres,
    /** Degrees, 0 is north and 90 is east. Of the vehicle while in one. */
    heading: v.optional(v.number()),
    /** Inside a building: x and y are then not a place on the map. */
    inside: v.optional(v.boolean()),
    /** While in a vehicle. Health 1000 is new, under 250 it burns. */
    vehicle: v.optional(v.object({ health: v.optional(v.number()) })),
  }),
  /** Fields the game table does not know are missing. */
  status: v.object({
    health: v.optional(v.number()),
    armour: v.optional(v.number()),
    /** Can be missing where the game counts it in another way (San Andreas). */
    maxHealth: v.optional(v.number()),
    maxArmour: v.optional(v.number()),
    /** Dollars; can be negative. */
    money: v.optional(v.number()),
    /** Stars, 0 to 6. */
    wanted: v.optional(v.number()),
    /** Game time. day: 1 Sunday to 7 Saturday. */
    clock: v.optional(v.object({ h: v.number(), m: v.number(), day: v.optional(v.number()) })),
    /** On a mission right now. */
    mission: v.optional(v.boolean()),
    /** Slot in the hand. */
    slot: v.optional(v.number()),
    /** type: the game's weapon number, 0 is the fist. total: all bullets, those in the clip included. */
    weapons: v.optional(v.array(v.object({ slot: v.number(), type: v.number(), clip: v.optional(v.number()), total: v.optional(v.number()) }))),
  }),
  /** What the game itself shows on its map right now. */
  blips: v.object({
    list: v.array(
      v.object({
        /** Place in the game's list; the same blip keeps it. */
        id: v.number(),
        x: metres,
        y: metres,
        z: metres,
        /** The game's icon number; 0 is a plain dot. */
        icon: v.number(),
        /** 1 vehicle, 2 person, 3 thing, 4 place, 5 mission contact, 6 searchlight, 7 pickup, 8 airstrip. */
        kind: v.number(),
        /** The game's colour number, or a colour as 0xRRGGBBAA. */
        colour: v.number(),
        /** The mark the player set on the game's map. */
        waypoint: v.optional(v.boolean()),
      }),
    ),
  }),
  /** Collectibles. Every 3 seconds at most. */
  collect: v.object({
    groups: v.array(
      v.object({
        /** "tags", "snapshots", "horseshoes", "oysters", "packages", "rampages", "jumps" ... */
        kind: v.string(),
        /** How many the game has in all. */
        total: v.number(),
        /** Still in the world now. Can be too low early in the game, when not all are laid out yet. */
        left: v.optional(v.number()),
        /** The game's own counter of those found. */
        found: v.optional(v.number()),
        /** [x, y, z] of those left; empty when only a counter is known. A spoiler: hidden until the player asks. */
        items: v.array(v.tuple([metres, metres, metres])),
      }),
    ),
  }),
};

/** The one protocol of the three games. A mod's src/protocol.ts only passes it on. */
export const gtaProtocol = defineProtocol({ version: 1, topics });

type Out<K extends keyof typeof topics> = v.InferOutput<(typeof topics)[K]>;
export type Hello = Out<"hello">;
export type Stage = Out<"stage">;
export type Files = Out<"files">;
export type Player = Out<"player">;
export type Status = Out<"status">;
export type Blip = Out<"blips">["list"][number];
export type Group = Out<"collect">["groups"][number];
export type Weapon = NonNullable<Status["weapons"]>[number];
