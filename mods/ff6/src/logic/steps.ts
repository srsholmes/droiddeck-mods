import type { LinkState } from "@mods/kit";

export interface Step {
  text: string;
  state: "done" | "now" | "later";
}

const STEPS = ["Game started with this companion on", "Game window found", "Game data found", "Save loaded"];

/** How far the game part has come. `stage` is the number from its hello message. */
export function steps(link: LinkState, stage = 0): Step[] {
  const reached = link === "waiting" || link === "port_busy" ? 0 : stage;
  return STEPS.map((text, i) => ({ text, state: i < reached ? "done" : i === reached ? "now" : "later" }));
}

/** One sentence about what to do or wait for, once the game part has reported in. The words before that are those of every companion, in @mods/ui. */
export function hint(stage = 0, { brake = false, stopped = false } = {}): string {
  if (brake) return "The game closed early three times, so the game part switched itself off. To try again, turn this companion off and on.";
  if (stopped && stage < 3) return "The companion could not read the game. The game itself is fine. To try again, restart the game.";
  if (stopped) return "The companion stopped reading, because it kept failing. The game itself is fine. To try again, restart the game.";
  if (stage < 3) return "The game is starting.";
  return "Load a save, or start a new game.";
}
