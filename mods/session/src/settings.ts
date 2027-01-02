import { createSettings } from "@mods/kit/react";

/** How much of the quiz is told. hidden: only how many. show: where the spots are, and how many tricks each has. reveal: the tricks too. */
export const LEVELS = ["hidden", "show", "reveal"] as const;
export type Telling = (typeof LEVELS)[number];

export const { useSettings, change } = createSettings<{ spots: Telling }>("session.settings", { spots: "hidden" }, ({ spots }) => {
  const known = LEVELS.find((l) => l === spots);
  return known ? { spots: known } : {};
});
