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

/** One sentence about what to do or wait for. */
export function hint(link: LinkState, stage = 0, { brake = false, stopped = false } = {}): string {
  if (link === "port_busy") return "Another app uses this companion's connection. Close it, then restart the game.";
  if (brake) return "The game closed early three times, so the game part switched itself off. To try again, turn this companion off and on.";
  if (stopped) return "The companion stopped reading, because it kept failing. The game itself is fine. To try again, restart the game.";
  if (link === "waiting") return "Start the game with this companion turned on.";
  if (stage < 3) return "The game is starting.";
  return "Load a save, or start a new game.";
}
