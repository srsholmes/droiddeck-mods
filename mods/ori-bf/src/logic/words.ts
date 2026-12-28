import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import type { protocol } from "../protocol.ts";

type Status = TopicData<typeof protocol, "status"> | undefined;
type Place = TopicData<typeof protocol, "place"> | undefined;
export type Words = Pick<LinkWords, "title" | "text">;
/** The parts of the game side, by the names it reports them with (game-src/plugin/Watcher.cs). */
export type PartName = "map" | "rooms" | "icons" | "numbers" | "abilities" | "goal" | "skill tree";

export const GAME = "Ori and the Blind Forest";
export const LOG = "ori-bf-companion/companion.log";

/** The game side stopped reading this for good, so what the page still has of it may be old. */
export const gaveUp = (status: Status, part: PartName) => status?.off.includes(part) ?? false;

/** What to say when the game talks but there is no map to show yet. `long`: it has been like this for two minutes. */
export function waitingWords(place: Place, long: boolean): Words {
  if (place?.doing === "title") return { title: "Ready", text: "Load a save and the map opens here." };
  if (place?.doing === "scene") return { title: "One moment", text: "The map opens as soon as Ori can move." };
  if (place?.doing === "loading") return { title: "Loading", text: "The map opens as soon as Ori can move." };
  if (place) return { title: "Where are we?", text: "Ori is not in an area of the game's map." };
  return {
    title: `Waiting for ${GAME}`,
    text: long ? `The game is running, but nothing can be read from it. ${LOG} in the game's folder says why.` : "The game is starting.",
  };
}

/** A word over the dimmed map when it does not show where Ori is now. */
export function pauseWord(place: NonNullable<Place>): string | undefined {
  if (place.doing === "play") return place.area === undefined ? "Ori has left this map" : undefined;
  return { scene: "Cut scene", title: "Title screen", loading: "Loading" }[place.doing];
}

/** The game's text without its marks: #light#, [Button], line breaks. */
export function plain(text: string | undefined): string | undefined {
  const words = text
    ?.replace(/[#$@*_^]/g, "")
    .replace(/\[([^\]]*)\]/g, (_, button: string) => button.replace(/([a-z])([A-Z])/g, "$1 $2"))
    .replace(/\s+/g, " ")
    .trim();
  return words || undefined;
}

const QUARTERS = ["", "¼", "½", "¾"];
/** Life in quarters of a cell, as cells: 11 is 2¾. */
export function quarters(n: number): string {
  const whole = Math.floor(n / 4);
  return `${whole || n % 4 === 0 ? whole : ""}${QUARTERS[n % 4]}`;
}

export const time = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
