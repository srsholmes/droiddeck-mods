// What to say when nothing arrives from the game. The game is silent while it is paused, loading or at its main menu.
import type { LinkState } from "@mods/kit";
import { clock } from "@mods/ui";

/** After this long a stopped page must no longer look live. */
export const OLD_AFTER_S = 15;

export type Silence = { kind: "live" } | { kind: "brief" } | { kind: "old" | "lost"; title: string; text: string };

/** `seconds`: since the last message. */
export function silence(link: LinkState, seconds: number): Silence {
  if (link === "connected") return { kind: "live" };
  if (link !== "stale") return { kind: "lost", title: `No signal for ${clock(seconds)}`, text: "It reconnects by itself" };
  if (seconds < OLD_AFTER_S) return { kind: "brief" };
  return { kind: "old", title: "Paused, or no save loaded", text: `Your run as it was ${clock(seconds)} ago` };
}
