import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export const GAME = "Session: Skate Sim";
/** What the helper writes while it runs, from the game's folder. */
export const LOG = "SESSIONDS/SESSIONDS.log";
export const STAGES: Record<TopicData<typeof protocol, "status">["stage"], string> = {
  starting: "starting",
  menu: "in the menus",
  playing: "skating",
  replay: "in the replay",
  unsupported: "another version",
  stopped: "stopped, see the log",
};
export const STOPPED = { title: "The companion has stopped", text: `The game goes on without it. ${LOG} in the game's folder says why.` };
/** The sticker has room for this many letters beside the number of the try. */
const STICKER = 20;
/** "XYZ - Mill": the game puts the letters of the city before a level's name. */
const CITY = /^([A-Z]{2,4}) - (?=\S)/;
/** What the game calls its levels without the city, which comes after the name where two would be called the same. */
export function shortNames(names: Readonly<Record<string, string>>): Record<string, string> {
  const short = Object.entries(names).map(([level, name]) => ({ level, name: name.replace(CITY, ""), city: CITY.exec(name)?.[1] }));
  return Object.fromEntries(
    short.map(({ level, name, city }) => [level, city && short.some((o) => o.level !== level && o.name === name) ? `${name}, ${city}` : name]),
  );
}
/** The game's name for the place, or else the level's file name as words: maps of others have no name there. */
export function placeOf(p: TopicData<typeof protocol, "place">): string {
  const name = nameOf(p);
  return name.length > STICKER ? `${name.slice(0, STICKER - 1).trimEnd()}…` : name;
}
/** The same, whole. */
export const nameOf = (p: TopicData<typeof protocol, "place">): string => p.name ?? (p.level.replace(/_+/g, " ").trim() || p.level);

/**
 * A text of the game without what it fills in itself: "{CURRENTCOUNT} of 3" says how far he is, which is not known here: " ×3" is left. And
 * `<button key="X"/>` is a picture of a button.
 */
export function plain(text: string | undefined): string | undefined {
  const s = text
    ?.replace(/<[^>]*>/g, "")
    .replace(/(?<=\S)[\s:-]*\{CURRENT[^}]*\}\s*(?:out of|of|\/)\s*(\d+)/g, " ×$1")
    .replace(/\{CURRENT[^}]*\}\s*(out of|of|\/)\s*/g, "")
    .replace(/\{[^}]*\}/g, "…")
    .replace(/\s+/g, " ")
    .replace(/[\s:\-–]+$/, "")
    .trim();
  return s || undefined;
}

const SEE = "Setup, behind the wheel, says why.";
/** What a page says while it has nothing to show. */
export const MAP = {
  menu: { title: "No level yet", text: "Load one in the game. Its map comes up here, all of it." },
  reading: "Reading the level: one to three minutes. After that the last map shows at once.",
  off: `The shapes of this level could not be read. ${SEE}`,
  never: "This level was not read yet. Start the game.",
  nothing: "There is nothing to draw in this level. You are on it all the same.",
  stopped: "This level was not read yet, and the companion has stopped.",
};
export const TASKS = {
  /** Above missions that were kept. */
  closed: "From the last time you played.",
  early: "From last time. The game's own are read in a moment.",
  partly: "Some steps are from last time: the game did not tell them yet.",
  old: `From last time: they could not be read now. ${SEE}`,
  reading: { title: "Reading your missions", text: "They come a few seconds after you are in a level." },
  none: { title: "Nothing to do", text: "You have no mission right now. Talk to people in the game to get one." },
  off: { title: "No missions", text: `They could not be read in this version of the game. ${SEE}` },
};
export const SPOTS = {
  reading: { title: "Reading the spots", text: "The game's list of tricks somebody once did comes a little after you are in a level." },
  none: { title: "No spots", text: "The game has no list of tricks for its levels here." },
  off: { title: "No spots", text: `The list of tricks could not be read in this version of the game. ${SEE}` },
};
