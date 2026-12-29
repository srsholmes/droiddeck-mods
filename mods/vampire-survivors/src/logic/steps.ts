import type { LinkState } from "@mods/kit";
import type { Hello } from "./gear.ts";

export interface Step {
  text: string;
  state: "done" | "now" | "later";
}

const STEPS = ["Game started with this companion on", "Game window found", "Game can be read", "Run started"];

/** How far the game part has come. `stage` is the number from its hello message. */
export function steps(link: LinkState, stage = 0): Step[] {
  const reached = link === "waiting" || link === "port_busy" ? 0 : stage;
  return STEPS.map((text, i) => ({ text, state: i < reached ? "done" : i === reached ? "now" : "later" }));
}

/** One sentence about what to do or wait for, once the game part has reported in. The words before that are those of every companion, in @mods/ui. */
export function hint(stage = 0, brake = false): string {
  if (brake) return "The game closed early three times, so the game part switched itself off. To try again, turn this companion off and on.";
  if (stage < 2) return "The game is starting.";
  if (stage < 3) return "Waiting for the game to answer. If this stays, send the log file from the game's folder.";
  return "Start a run and your build shows up here.";
}

/** The game part has stopped reading this for good, so what the page still has of it may be old. */
export const gaveUp = (hello: Hello | undefined, topic: "pool") => hello?.off.includes(`${topic}: it kept failing`) ?? false;
