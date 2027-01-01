import { createSettings } from "@mods/kit/react";

/** `hints`: names of places that were not visited yet. `todo`: the guidebook without what is finished. */
export const { useSettings, change } = createSettings("spyro-reignited.settings", { hints: false, todo: false });
