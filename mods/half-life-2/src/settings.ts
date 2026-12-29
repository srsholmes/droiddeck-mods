import { createSettings } from "@mods/kit/react";

/** `hints`: how many caches a chapter has, how far the nearest is, and what to change to when a gun runs dry. */
export const { useSettings, change } = createSettings("half-life-2.settings", { hints: false });
