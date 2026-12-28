import { createSettings } from "@mods/kit/react";

/** `hints`: what to do next, what comes, and what to cook. On at first. Off: only what the game's own meters, clock and bags show. */
export const { useSettings, change } = createSettings("dont-starve.settings", { hints: true });
