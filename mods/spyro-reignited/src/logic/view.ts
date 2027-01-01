import type { Data } from "./found.ts";

export const GAME = "Spyro Reignited Trilogy";
/** Where the helper writes, from the game's folder. */
export const LOG = "SPYRODS/SPYRODS.log";

export type Page = "starting" | "unsupported" | "stopped" | "menu" | "reading" | "no-save" | "which-save" | "level";
interface Told {
  status: Data<"status"> | undefined;
  steps: Data<"steps"> | undefined;
  place: Data<"place"> | undefined;
  levels: Data<"levels"> | undefined;
  save: Data<"save"> | undefined;
}
/** What can be shown. Counts only when they are surely of the save that is played, and of this game. */
export function pageOf({ status, steps, place, levels, save }: Told): Page {
  const stage = status?.stage;
  if (stage === "unsupported" || stage === "stopped") return stage;
  if (stage === "menu") return "menu";
  if (!place?.active) return stage === undefined || stage === "starting" ? "starting" : "reading";
  const game = Math.floor(place.id / 100);
  if (steps?.save === "failed") return "no-save";
  if (save?.game !== game || save.state === "reading") return "reading";
  if (save.state === "unknown") return "which-save";
  return levels?.game === game ? "level" : "reading";
}

export const WORDS: Record<Exclude<Page, "menu" | "level" | "unsupported">, { title: string; text: string }> = {
  starting: {
    title: "The game is starting",
    text: "Choose a game and a save, and your finds show up here.",
  },
  stopped: {
    title: "The companion has stopped",
    text: `The game goes on without it. Setup says why, and so does ${LOG} in its folder. Start the game again to try once more.`,
  },
  reading: { title: "Opening your guidebook", text: "One moment." },
  "no-save": {
    title: "Your save can't be read",
    text: "The game itself is fine. Setup says how far it got.",
  },
  "which-save": {
    title: "Which save is this?",
    text: "You have more than one of this game, and the game doesn't say which one you are playing. So nothing is counted here.",
  },
};

/** 104.2 seconds as "1:44.2". */
export const time = (seconds: number) => {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
};
export const number = (n: number) => n.toLocaleString("en-US");
