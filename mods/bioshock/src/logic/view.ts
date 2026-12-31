import type { LinkState } from "@mods/kit";

type Stage = "starting" | "menu" | "loading" | "playing" | "unsupported" | "stopped";
/** Which screen to show instead of the game's: undefined means the game's own data can be shown. */
export type Wait = "link" | "starting" | "menu" | "loading" | "reading" | "unsupported" | "stopped";

export function waitFor(link: LinkState, stage: Stage | undefined, anything: boolean): Wait | undefined {
  if (link !== "connected" && link !== "stale") return "link";
  if (stage === undefined) return "starting";
  if (stage === "playing") return anything ? undefined : "reading";
  if (stage === "loading") return anything ? undefined : "loading"; // the last screen stays
  return stage;
}
