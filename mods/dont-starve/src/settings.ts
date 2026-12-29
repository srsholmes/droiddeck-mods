import { createPlaces, createSettings } from "@mods/kit/react";

/** `hints`: what to do next, what comes, and what to cook. On at first. Off: only what the game's own meters, clock and bags show. */
export const { useSettings, change } = createSettings("dont-starve.settings", { hints: true });

/** What the game's own screen and this page both show. meters: health, hunger and sanity. */
export const places = createPlaces("dont-starve.places", { clock: ["both", "top", "bottom"], meters: ["both", "top", "bottom"] });
