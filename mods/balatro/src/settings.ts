import { createSettings } from "@mods/kit/react";

/** `calculator`: what the selected cards will score. On at first, since it is what this companion is for. */
export const { useSettings, change } = createSettings("balatro.settings", { calculator: true });
