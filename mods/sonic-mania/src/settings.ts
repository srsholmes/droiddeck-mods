import { createSettings } from "@mods/kit/react";

/**
 * `rings`: the giant rings on the map, with the way to the nearest. `all`: the whole act, not only what was seen.
 * `near`: the map as large as the game's own pixels instead of half that.
 */
export const { useSettings, change } = createSettings("sonic-mania.settings", { rings: true, all: false, near: false });
