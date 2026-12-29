import { createSettings } from "@mods/kit/react";

/** `hints`: timed doors, and openings on the map that lead to rooms not explored yet. On at first. */
export const { useSettings, change } = createSettings("dead-cells.settings", { hints: true });
