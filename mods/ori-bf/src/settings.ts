import { createSettings } from "@mods/kit/react";

/** `hints`: also what the player has not found. Off: the page shows no more than the game's own map and menus. */
export const { useSettings, change } = createSettings("ori-bf.settings", { hints: false });
