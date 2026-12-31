import { createSettings } from "@mods/kit/react";

/** The player's choices. hints: kills, alarms, and how many runes, charms, coins, shrines and paintings a mission holds. */
export const { useSettings, change } = createSettings("dishonored.settings", { hints: false });
