import type { FileState } from "../art/files.ts";
import type { Data } from "./view.ts";

export const GAME = "Sonic Mania";
/** What the helper writes while it runs, from the game's folder. */
export const LOG = "SMDS/SMDS.log";

export const STAGES: Record<Data<"status">["stage"], string> = {
  starting: "starting",
  menu: "in the menus",
  act: "in an act",
  special: "in a special stage",
  bonus: "in a bonus stage",
  other: "between acts",
  unsupported: "another version",
  stopped: "stopped, see the log",
};
export const PICTURE: Record<FileState, string> = { none: "not needed now", reading: "being read", ready: "read", failed: "could not be read" };
export const STOPPED = { title: "The companion has stopped", text: `The game goes on without it. ${LOG} in the game's folder says why.` };
export const MENU = { title: "Ready", text: "The map comes up when an act starts." };
export const NO_PLAYER = "The player was not found";
export const noSave = (lost: boolean) => (lost ? "Your emeralds could not be read" : "Looking for your emeralds");
export const NO_FILES = "No map of this act";
