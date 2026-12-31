import type { TopicData } from "@mods/kit";
import type { ArtState } from "../art/files.ts";
import type { protocol } from "../protocol.ts";

export type Stage = TopicData<typeof protocol, "status">["stage"];

export const GAME = "VVVVVV";
/** What the helper writes while it runs, from the game's folder. */
export const LOG = "VVVVVVDS/VVVVVVDS.log";
/** For the whole world, and for rooms without a name of their own. */
export const WORLD = "The other dimension";

export const STAGES: Record<Stage, string> = {
  starting: "starting",
  menu: "in the menus",
  playing: "playing",
  paused: "paused",
  complete: "at the end",
  unsupported: "another version",
  stopped: "reading stopped",
};
export const ART: Record<ArtState, string> = { waiting: "not read yet", reading: "being read", ready: "read", failed: "not readable" };
export const STOPPED = { title: "The companion has stopped", text: `The game goes on without it. ${LOG} in the game's folder says why.` };
export const STARTING = { title: "The game is starting", text: "The map shows once you play." };
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
