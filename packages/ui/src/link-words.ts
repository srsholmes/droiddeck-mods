import type { LinkState } from "@mods/kit";

/** 65 seconds as "1:05". */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;

/** The usual words when the game side does not know this version of the game. */
export const UNSUPPORTED = { title: "This game version isn't supported yet", text: "The game itself is fine. Nothing is read from it." };

/** Waiting longer than this means more than a slow start. */
export const LONG_WAIT_S = 120;

export interface LinkWords {
  /** "quiet" goes over the dimmed last screen; the others take the whole panel. */
  kind: "waiting" | "busy" | "other-version" | "quiet";
  title: string;
  text: string;
}

export interface LinkFacts {
  /** How long the link has been like this: useSecondsIn(). */
  seconds?: number;
  /** useOtherVersion() of the kit. */
  otherVersion?: boolean;
  /** What to do while waiting, when "start the game" is not all. */
  start?: string;
  /** The game side's log file, from the game's folder. Named when the wait gets long. */
  log?: string;
}

/** What the player reads about the link, the same in every companion. Undefined while all is well. */
export function linkWords(link: LinkState, game: string, { seconds = 0, otherVersion = false, start, log }: LinkFacts = {}): LinkWords | undefined {
  if (link === "port_busy") return { kind: "busy", title: "Another companion is in the way", text: "Close it, then start the game again." };
  if (link === "waiting") {
    const long = log !== undefined && seconds >= LONG_WAIT_S;
    return {
      kind: "waiting",
      title: `Waiting for ${game}`,
      text: long ? `Still nothing. If the game is running, ${log} in its folder says why.` : (start ?? "Start the game with this companion turned on."),
    };
  }
  if (otherVersion) return { kind: "other-version", title: "The companion was updated", text: "Close the game and start it again." };
  if (link === "stale") return { kind: "quiet", title: `No signal for ${clock(seconds)}`, text: "What you see may be old." };
  return undefined;
}
