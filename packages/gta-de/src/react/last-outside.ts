import type { LinkState } from "@mods/kit";
import { useRef } from "react";
import { lastOutside, type Memory } from "../logic/outside.ts";
import type { Player, Stage } from "../protocol.ts";

/** Where to draw you: inside a building, the last place outside in this save. */
export function useLastOutside(player: Player | undefined, link: LinkState, stage: Stage | undefined): Player | undefined {
  const memory = useRef<Memory>({});
  const playing = stage?.at === "playing";
  memory.current = lastOutside(memory.current, player, playing && link === "connected" ? "live" : playing && link === "stale" ? "quiet" : "away");
  return memory.current.show;
}
