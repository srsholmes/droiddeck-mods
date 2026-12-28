import { createSettings } from "@mods/kit/react";

/** `hints`: evolutions and what they need, where a card leads, our pick, and what the stage has planned. Off until asked for. */
export const { useSettings, change } = createSettings("vampire-survivors.settings", { hints: false });
