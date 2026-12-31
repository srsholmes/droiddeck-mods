import { createSettings } from "@mods/kit/react";

/** `hints`: also marks the trinkets the player has not found on the map. */
export const { useSettings, change } = createSettings("vvvvvv.settings", { hints: false });
