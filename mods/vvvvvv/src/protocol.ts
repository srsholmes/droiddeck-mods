import { defineProtocol, v } from "@mods/kit";

const step = v.picklist(["waiting", "ok", "failed"]);
/** A room on the ship's map: column and row, both 0 to 19. */
const room = v.tuple([v.number(), v.number()]);
/** Who is aboard: Viridian, Violet, Vitellary, Vermilion, Verdigris, Victoria. */
const crew = v.pipe(v.array(v.boolean()), v.length(6));
/** One of the two saves that "continue" offers. */
const save = v.object({ seconds: v.number(), trinkets: v.number(), crew });

/** Everything the helper sends (game-src/game.c), and the only definition of it. A field that is unknown is left out. */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    hello: v.object({
      /** Version of the helper. */
      exporter: v.string(),
      /** Version of the game, as its program names it: "2.4.4". Missing until found. */
      game: v.optional(v.string()),
    }),
    /** What worked so far, for Setup. */
    steps: v.object({
      attached: step,
      /** The program is laid out as the helper knows it. */
      build: step,
      /** The game's numbers were found in its memory. */
      data: step,
      note: v.optional(v.string()),
      /** Cost of the reading: reads and KB a second, slowest read in ms. Missing until measured. */
      calls: v.optional(v.number()),
      kb: v.optional(v.number()),
      slowest: v.optional(v.number()),
    }),
    status: v.object({
      /**
       * starting: no game, or it is left alone for some seconds. menu: title screen, or the level editor. playing. paused:
       * its map, pause or options screen, or a teleporter. complete: the ending. unsupported: another build. stopped: gave
       * up; steps.note says why.
       */
      stage: v.picklist(["starting", "menu", "playing", "paused", "complete", "unsupported", "stopped"]),
      /** What is played, while playing or paused; when complete, only "level". replay: a level replayed on its own. lab: the secret lab. level: made by a player. */
      mode: v.optional(v.picklist(["story", "trial", "nodeath", "replay", "lab", "level"])),
    }),
    /** The room. Told when two looks in a row found the player there. {"active": false} outside of play. */
    place: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** On the map. Missing in the final level and in a player-made level, which are not on it. */
        at: v.optional(room),
        /** The final level: the ship's map has no signal there. */
        final: v.optional(v.literal(true)),
        /** As the game shows it. Missing where a room has none. */
        name: v.optional(v.string()),
        /** Title of a player-made level. Missing when it is tried out in the editor. */
        level: v.optional(v.string()),
      }),
    ]),
    /** Viridian. Twice a second at most. */
    me: v.object({
      /** In the room, 0 to 1 from its left and top; in the tower, from the top of the whole tower. Missing when there is no Viridian. */
      x: v.optional(v.number()),
      y: v.optional(v.number()),
      /** Gravity is turned over. */
      flipped: v.boolean(),
      /** Just died. */
      dead: v.optional(v.literal(true)),
    }),
    /** The numbers of this game. */
    run: v.object({
      deaths: v.number(),
      flips: v.number(),
      crew,
      /** Numbers of the trinkets found, from 0. In the story they belong to map.trinkets. */
      trinkets: v.array(v.number()),
      /** The room with the most deaths since a save was loaded. Missing before the first death. */
      hardest: v.optional(v.object({ deaths: v.number(), name: v.optional(v.string()) })),
    }),
    clock: v.object({ seconds: v.number() }),
    /** The ship's map. Not sent for a player-made level. */
    map: v.object({
      /** 400 rooms, row by row, "1" where the player has been. The game marks the whole tower at once. */
      seen: v.pipe(v.string(), v.regex(/^[01]{400}$/)),
      teleporters: v.array(room),
      /** Where trinkets are; the place in this list is the trinket's number. Two of the twenty have no place on the map. */
      trinkets: v.array(room),
      /** What the game itself draws on its map by now. targets: teleporters not reached yet, as question marks. */
      shows: v.object({ teleporters: v.boolean(), targets: v.boolean(), trinkets: v.boolean() }),
    }),
    /** Deaths by room since the save was loaded: [row * 20 + column, deaths]. The final level's are not in it. */
    deaths: v.object({ rooms: v.array(v.tuple([v.number(), v.number()])) }),
    trial: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** Seconds to beat. */
        par: v.number(),
        /** Trinkets to find. */
        trinkets: v.number(),
        /** The par time is over. */
        late: v.boolean(),
        /** The countdown before the start still runs. */
        ready: v.boolean(),
      }),
    ]),
    /** The saves, which the game reads as it starts; one that is missing here does not exist. auto: made at a teleporter. quick: made by hand. */
    saves: v.object({ auto: v.optional(save), quick: v.optional(save) }),
  },
});
