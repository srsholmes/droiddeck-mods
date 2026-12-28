import { defineProtocol, v } from "@mods/kit";

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. Leave a field out when it is unknown; never send 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({ exporter: v.string(), build: v.optional(v.string()) }),
    /** At most twice a second, only when something changed. {"active": false} between runs. */
    run: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({ active: v.literal(true), life: v.number(), maxLife: v.number(), gold: v.number(), area: v.optional(v.string()) }),
    ]),
  },
});
