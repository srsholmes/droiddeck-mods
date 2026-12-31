import { createSettings } from "@mods/kit/react";

/** The player's choices. hints: the game's own hint for a goal, and how many rooms are left. near: the map around the player only. goals: all goals instead of the map. */
export const { useSettings, change } = createSettings("bioshock.settings", { hints: false, near: false, goals: false });
