import type { LinkState } from "@mods/kit";
import type { Stage } from "@mods/gta-de";

export interface Waiting {
  title: string;
  text: string;
  /** How many of the three steps are done. */
  done: 0 | 1 | 2;
  trouble?: true;
}
export const STEPS = ["Companion is linked", "GTA III is running", "First data from Liberty City"] as const;

const because = (why = "no reason given") => `${why[0]!.toUpperCase()}${why.slice(1)}. The game carries on.`;

/** What to say while there is nothing to show; nothing once the game is talking. */
export function waiting(link: LinkState, stage: Stage | undefined, playing: boolean): Waiting | undefined {
  if (link === "port_busy") return { title: "Port is taken", text: "Close other companion apps, then start GTA III again.", done: 0, trouble: true };
  if (link === "waiting") return { title: "Start GTA III", text: "This page wakes up when the game starts.", done: 0 };
  switch (stage?.at) {
    case "stopped":
      return { title: "Reading has stopped", text: because(stage.why), done: 2, trouble: true };
    case "unsupported":
      return { title: "Can't read this game", text: because(stage.why), done: 2, trouble: true };
    case "starting":
      return { title: "Nearly there", text: "The game is left alone while it starts.", done: 2 };
    case "menu":
      return { title: "Load your game", text: "The map opens when you are in the city.", done: 2 };
    case "playing":
      return playing ? undefined : { title: "Load your game", text: "The map opens when you are in the city.", done: 2 };
    default:
      return { title: "Waiting for the game", text: "The Rockstar launcher comes first.", done: 1 };
  }
}
