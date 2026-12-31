import { createSettings } from "@mods/kit/react";

/** `hints`: also marks the levels that hide a warp zone the player has not found. */
export const { useSettings, change } = createSettings("super-meat-boy.settings", { hints: false });
