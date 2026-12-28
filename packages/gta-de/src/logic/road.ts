import type { LinkState } from "@mods/kit";
import type { Stage } from "../protocol.ts";

export type Mark = "done" | "now" | "todo" | "failed";
export interface Stop {
  name: string;
  mark: Mark;
}
export interface Road {
  stops: Stop[];
  /** What is going on, and what to do about it. */
  title: string;
  text: string;
  /** Only then is what the page shows the present. */
  live: boolean;
}

/** The way from Steam into a save, and how far it got. */
export function road(link: LinkState, stage: Stage | undefined, game: string): Road {
  const names = ["Steam", "Rockstar launcher", game, "Your save"];
  const at = (reached: number, title: string, text: string, how: { failed?: boolean; live?: boolean } = {}): Road => ({
    stops: names.map((name, i) => ({ name, mark: i < reached ? "done" : i > reached ? "todo" : how.failed ? "failed" : "now" })),
    title,
    text,
    live: !!how.live,
  });
  if (link === "port_busy")
    return at(0, "Another app is in the way", `It uses this companion's port. Close other companion apps, then restart ${game}.`, { failed: true });
  if (link === "waiting" || !stage) return at(0, `Waiting for ${game}`, "Start the game from Steam with this companion turned on.");
  if (link === "stale")
    return at(stage.at === "playing" ? 3 : 2, "The line went quiet", "What you see may be old. If the game still runs, it comes back by itself.", {
      failed: true,
    });
  switch (stage.at) {
    case "launcher":
      return at(1, "Waiting for the launcher", "Rockstar's launcher opens the game. Look at the top screen: it may want you to sign in or press Play.");
    case "starting":
      return at(2, "The game is starting", "It is left alone for the first 15 seconds.");
    case "menu":
      return at(3, "Load your save", "The page wakes up when you are in the world.");
    case "playing":
      return at(4, "Everything is on", "", { live: true });
    case "unsupported":
      return at(2, "This version is not known", `${sentence(stage.why)} Nothing is read, and the game runs as always.`, { failed: true });
    case "stopped":
      return at(2, "The companion stopped reading", `${sentence(stage.why)} The game runs on as always. Restart it to try again.`, { failed: true });
  }
}
const sentence = (s = "The reason is in log.txt") => `${s[0]!.toUpperCase()}${s.slice(1)}.`;
