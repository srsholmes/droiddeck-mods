import type { Status } from "../protocol.ts";

/** Parts that should not show on top, but the game still draws: this version of the game lacks something, or the mod is older than the page. */
export function stillAbove<P extends string>(asked: readonly P[], status: Status | undefined): P[] {
  if (status?.stage !== "playing" || status.parts.knight === "waiting") return [];
  return asked.filter((part) => !status.hidden?.includes(part));
}
