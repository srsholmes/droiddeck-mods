import { createSettings } from "@mods/kit/react";

/** The player's choices. hints: the game's own hint for a goal, and how many places and kinds of ammunition are still unseen. */
export const { useSettings, change } = createSettings("bioshock-2.settings", { hints: false });
