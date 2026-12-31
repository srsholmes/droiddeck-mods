import type { LinkState } from "@mods/kit";

type Stage = "starting" | "menu" | "loading" | "playing" | "other" | "unsupported" | "stopped";
/** Which screen to show instead of the game's: undefined means the game's own data can be shown. */
export type Wait = "link" | "starting" | "menu" | "loading" | "reading" | "other" | "unsupported" | "stopped";

export function waitFor(link: LinkState, stage: Stage | undefined, hasMission: boolean): Wait | undefined {
  if (link !== "connected" && link !== "stale") return "link";
  if (stage === undefined) return "starting";
  if (stage === "playing") return hasMission ? undefined : "reading";
  if (stage === "loading") return hasMission ? undefined : "loading"; // the last screen stays
  return stage;
}
