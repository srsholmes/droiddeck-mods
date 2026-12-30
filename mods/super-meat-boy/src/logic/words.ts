import type { FactsState } from "../art/files.ts";
import type { Stage } from "./view.ts";

export const GAME = "Super Meat Boy";
/** What the helper writes while it runs, from the game's folder. */
export const LOG = "SMBDS/SMBDS.log";

export const STAGES: Record<Stage, string> = {
  starting: "the game is starting",
  menu: "in the menus",
  chapters: "choosing a chapter",
  levels: "choosing a level",
  playing: "in a level",
  paused: "paused in a level",
  finished: "a level is done",
  unsupported: "another game version",
  stopped: "stopped, see the log",
};
export const FACTS: Record<FactsState["state"], string> = {
  waiting: "not read yet",
  reading: "being read",
  ready: "read from your game",
  failed: "could not be read",
};
export const STOPPED = { title: "The companion has stopped", text: `The game goes on without it. ${LOG} in the game's folder says why.` };
/** Under the last screen, when only the save file can be read. */
export const fromSave = (stage: Stage | undefined): string =>
  stage === "unsupported" ? "Game version not supported yet: from your save file" : "Live reading has stopped: from your save file";
/** Nothing of the player yet. */
export const NO_SAVE = { title: "Your save isn't loaded yet", text: "It shows here once the game has read it." };
